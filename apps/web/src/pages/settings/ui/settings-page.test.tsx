import type * as Bridge from '@yapp-plus/app-bridge/web';
import { configureAnalyticsCapture, type AnalyticsEvent } from '@/shared/lib/analytics/capture';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as Auth from '@/features/auth';
import { SettingsPage } from './settings-page';

const navigation = vi.hoisted(() => ({
  back: vi.fn<() => void>(),
  push: vi.fn<(activityName: string, params: object) => void>(),
  replace: vi.fn<(activityName: string, params: object) => void>(),
  pop: vi.fn<() => void>(),
  isRoot: false,
}));

const signOut = vi.hoisted(() => vi.fn<() => Promise<unknown>>());
vi.mock('@yapp-plus/app-bridge/web', async (importOriginal) => ({
  ...(await importOriginal<typeof Bridge>()),
  getAppBridge: () => ({ signOut }),
}));

const authSession = vi.hoisted(() => ({ isNative: false }));

vi.mock('@stackflow/react', () => ({
  useFlow: () => navigation,
  useActivity: () => ({ isRoot: navigation.isRoot, isActive: true }),
}));

vi.mock('@/features/auth', async (importOriginal) => ({
  ...(await importOriginal<typeof Auth>()),
  useNativeAuthSession: () => authSession,
}));

afterEach(() => vi.restoreAllMocks());
beforeEach(() => {
  vi.clearAllMocks();
  authSession.isNative = false;
});

function renderSettingsPage(failCapture = false) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  const events: AnalyticsEvent[] = [];
  configureAnalyticsCapture(queryClient, (event) => {
    events.push(event);

    if (failCapture) {
      throw new Error('전송 실패');
    }
  });
  render(
    <QueryClientProvider client={queryClient}>
      <SettingsPage />
    </QueryClientProvider>,
  );

  return events;
}

describe('SettingsPage', () => {
  it('조회 전 알림 스위치 대신 스켈레톤을 표시한다', () => {
    renderSettingsPage();
    expect(screen.queryByRole('switch', { name: '알림' })).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: '알림 설정을 불러오고 있어요' })).toHaveAttribute(
      'aria-busy',
      'true',
    );
  });

  it('설정 헤더와 모든 메뉴 항목을 정상적으로 렌더링한다', () => {
    renderSettingsPage();

    expect(screen.getByRole('heading', { name: '설정' })).toBeInTheDocument();
    expect(screen.getByText('알림')).toBeInTheDocument();
    expect(screen.getByText('개인정보 처리 방침')).toBeInTheDocument();
    expect(screen.getByText('이용 약관')).toBeInTheDocument();
    expect(screen.getByText('회원 탈퇴')).toBeInTheDocument();
    const logoutButton = screen.getByRole('button', { name: '로그아웃' });
    expect(logoutButton).toBeInTheDocument();
    expect(logoutButton.closest('main')).toBeNull();
  });

  it('브라우저에서는 공개 약관 문서를 새 탭으로 연다', () => {
    renderSettingsPage();

    expect(screen.getByRole('link', { name: '개인정보 처리 방침' })).toHaveAttribute(
      'href',
      'https://yapp-workspace.notion.site/3db2106a0e8480899e28c3788ebeaa6f',
    );
    expect(screen.getByRole('link', { name: '이용 약관' })).toHaveAttribute(
      'href',
      'https://yapp-workspace.notion.site/3db2106a0e84806f91f8d6c4ac97af5f',
    );

    for (const link of screen.getAllByRole('link')) {
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    }
  });

  it('iOS WebView에서는 외부 URL 처리를 위해 현재 창으로 약관 문서를 연다', () => {
    authSession.isNative = true;
    renderSettingsPage();

    for (const link of screen.getAllByRole('link')) {
      expect(link).toHaveAttribute('target', '_self');
      expect(link).not.toHaveAttribute('rel');
    }
  });

  it('회원 탈퇴 클릭 시 SEED 다이얼로그가 열리고 탈퇴하기 클릭 시 로그인으로 이동한다', async () => {
    const user = userEvent.setup();
    renderSettingsPage();

    const withdrawBtn = screen.getByRole('button', { name: /회원 탈퇴/i });
    await user.click(withdrawBtn);

    expect(screen.getByRole('alertdialog', { name: '정말 탈퇴하시겠어요?' })).toBeInTheDocument();
    expect(screen.getByText('탈퇴하시면 모든 정보가 삭제돼요.')).toBeInTheDocument();

    const confirmWithdrawBtn = screen.getByRole('button', { name: '탈퇴하기' });
    await user.click(confirmWithdrawBtn);

    expect(navigation.push).toHaveBeenCalledWith('Login', {});
  });

  it('회원 탈퇴 팝업을 취소하면 닫고 로그인으로 이동하지 않는다', async () => {
    const user = userEvent.setup();
    renderSettingsPage();

    await user.click(screen.getByRole('button', { name: /회원 탈퇴/i }));
    await user.click(screen.getByRole('button', { name: '취소' }));

    expect(screen.queryByRole('heading', { name: '정말 탈퇴하시겠어요?' })).not.toBeInTheDocument();
    expect(navigation.push).not.toHaveBeenCalled();
  });

  it('로그아웃 클릭 시 SEED 다이얼로그가 열리고 로그아웃 확인 클릭 시 로그인으로 이동한다', async () => {
    const user = userEvent.setup();
    const events = renderSettingsPage();

    const logoutTrigger = screen.getByRole('button', { name: '로그아웃' });
    await user.click(logoutTrigger);

    expect(screen.getByRole('alertdialog', { name: '로그아웃 할까요?' })).toBeInTheDocument();

    // 다이얼로그 내부의 로그아웃 확인 버튼
    const dialogConfirmBtns = screen.getAllByRole('button', { name: '로그아웃' });
    const confirmBtn = dialogConfirmBtns[dialogConfirmBtns.length - 1];
    expect(confirmBtn).toBeDefined();

    if (confirmBtn) {
      await user.click(confirmBtn);
    }

    expect(navigation.push).toHaveBeenCalledWith('Login', {});
    expect(events).toEqual([]);
  });

  it.each([{ status: 'SIGNED_OUT' }, { status: 'ERROR', code: 'NETWORK', retryable: true }])(
    '앱에서 확인한 로그아웃만 기록하고 분석 실패에도 요청을 보낸다 ($status)',
    async (result) => {
      authSession.isNative = true;
      vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('YAPPPlusWebView');
      signOut.mockResolvedValueOnce(result);
      const events = renderSettingsPage(true);
      const user = userEvent.setup();
      await user.click(screen.getByRole('button', { name: '로그아웃' }));
      await user.click(screen.getByRole('button', { name: '취소' }));
      await user.click(screen.getByRole('button', { name: '로그아웃' }));
      expect(events).toEqual([]);
      const dialog = screen.getByRole('alertdialog');
      await user.click(within(dialog).getByRole('button', { name: '로그아웃' }));
      expect(events).toEqual([{ name: 'logged_out' }]);
      await waitFor(() => expect(signOut).toHaveBeenCalledOnce());
    },
  );

  it('로그아웃 팝업을 취소하면 닫고 로그인으로 이동하지 않는다', async () => {
    const user = userEvent.setup();
    renderSettingsPage();

    await user.click(screen.getByRole('button', { name: '로그아웃' }));
    await user.click(screen.getByRole('button', { name: '취소' }));

    expect(screen.queryByRole('heading', { name: '로그아웃 할까요?' })).not.toBeInTheDocument();
    expect(navigation.push).not.toHaveBeenCalled();
  });

  it.each([
    ['회원 탈퇴', '정말 탈퇴하시겠어요?'],
    ['로그아웃', '로그아웃 할까요?'],
  ])(
    '%s 확인창은 바깥 클릭으로 닫히지 않고 취소 후 진입 버튼으로 포커스를 돌린다',
    async (triggerName, title) => {
      const user = userEvent.setup();
      renderSettingsPage();
      const trigger = screen.getByRole('button', { name: triggerName });
      await user.click(trigger);
      const dialog = await screen.findByRole('alertdialog', { name: title });
      await user.click(document.body);
      expect(dialog).toBeVisible();
      await user.click(within(dialog).getByRole('button', { name: '취소' }));
      await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
      await waitFor(() => expect(trigger).toHaveFocus());
      expect(navigation.push).not.toHaveBeenCalled();
    },
  );

  it('뒤로가기 버튼이 렌더링된다', () => {
    renderSettingsPage();

    expect(screen.getByRole('button', { name: '뒤로가기' })).toBeInTheDocument();
  });
});
