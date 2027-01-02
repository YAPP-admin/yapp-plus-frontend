import type * as AuthFeature from '@/features/auth';
import { configureAnalyticsCapture, type AnalyticsEvent } from '@/shared/lib/analytics/capture';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import { render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  StartupContentPublisherContext,
  type StartupContentPublisher,
} from '@/shared/lib/monitoring/startup-content';
import { LoginPage } from './login-page';

const flow = vi.hoisted(() => ({
  push: vi.fn<(activityName: string, params: object) => void>(),
  replace: vi.fn<(activityName: string, params: object) => void>(),
}));
const signIn = vi.hoisted(() => vi.fn<() => Promise<unknown>>());
vi.mock('@yapp-plus/app-bridge/web', () => ({ getAppBridge: () => ({ signIn }) }));
vi.mock('@stackflow/react', () => ({ useFlow: () => flow }));
vi.mock('@/features/auth', async (importOriginal) => {
  const auth = await importOriginal<typeof AuthFeature>();

  return { ...auth, useNativeAuthSession: () => ({ isNative: auth.isNativeWebView() }) };
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

function renderLoginPage({
  native = false,
  initialError = false,
  failCapture = false,
  publishStartupContent,
}: {
  native?: boolean;
  initialError?: boolean;
  failCapture?: boolean;
  publishStartupContent?: StartupContentPublisher;
} = {}) {
  if (native) {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('YAPPPlusWebView');
  }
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
      <StartupContentPublisherContext value={publishStartupContent}>
        <LoginPage initialError={initialError} />
      </StartupContentPublisherContext>
    </QueryClientProvider>,
  );

  return events;
}

describe('LoginPage', () => {
  it('로그인 타이틀을 올바르게 표시한다', () => {
    renderLoginPage();
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /당신의 작은 아이디어가/,
      }),
    ).toBeInTheDocument();
  });

  it('구글 및 애플 소셜 로그인 버튼을 제공한다', () => {
    renderLoginPage();
    const googleButton = screen.getByRole('button', { name: '구글로 계속하기' });
    const appleButton = screen.getByRole('button', { name: '애플로 계속하기' });

    expect(googleButton).toBeInTheDocument();
    expect(googleButton).toHaveAttribute('type', 'button');

    expect(appleButton).toBeInTheDocument();
    expect(appleButton).toHaveAttribute('type', 'button');
  });

  it('소셜 로고를 SEED PrefixIcon으로 렌더링하고 스크린 리더에서 숨긴다', () => {
    renderLoginPage();

    for (const name of ['구글로 계속하기', '애플로 계속하기']) {
      const icon = screen.getByRole('button', { name }).querySelector('svg');
      expect(icon).toHaveClass('seed-prefix-icon');
      expect(icon).toHaveAttribute('aria-hidden', 'true');
    }
  });

  it('마스코트 일러스트를 스크린 리더에 하나의 이미지로 노출한다', () => {
    renderLoginPage();
    const mascot = screen.getByRole('region', { name: 'YAPP 마스코트 일러스트' });
    expect(within(mascot).getByRole('img')).toHaveAccessibleName(
      '노트북으로 작업 중인 부엉이 캐릭터',
    );
  });

  it('일반 브라우저에서 애플 로그인은 앱 안내를 표시한다', async () => {
    const user = userEvent.setup();
    renderLoginPage();
    await user.click(screen.getByRole('button', { name: '애플로 계속하기' }));
    expect(screen.getByText(/YAPP\+ 앱에서 이용할 수 있어요/)).toBeInTheDocument();
  });

  it('일반 브라우저에서 구글 로그인은 앱 안내를 표시한다', async () => {
    const user = userEvent.setup();
    renderLoginPage();
    expect(
      screen.queryByRole('heading', { name: '앗, 오류가 발생했어요!' }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '구글로 계속하기' }));

    expect(screen.getByRole('alertdialog', { name: '앗, 오류가 발생했어요!' })).toBeInTheDocument();
    expect(screen.getByText(/YAPP\+ 앱에서 이용할 수 있어요/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '닫기' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '제보하기' })).toBeInTheDocument();
  });

  it('오류 안내는 바깥을 눌러도 유지되고 Escape로 닫을 수 있다', async () => {
    const user = userEvent.setup();
    renderLoginPage();
    await user.click(screen.getByRole('button', { name: '구글로 계속하기' }));
    await user.click(document.body);
    expect(screen.getByRole('alertdialog', { name: '앗, 오류가 발생했어요!' })).toBeVisible();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(signIn).not.toHaveBeenCalled();
  });

  it.each(['{Enter}', ' '])('오류 안내를 %s 키로 닫고 로그인 화면을 유지한다', async (key) => {
    const user = userEvent.setup();
    renderLoginPage();
    await user.click(screen.getByRole('button', { name: '구글로 계속하기' }));
    const closeButton = screen.getByRole('button', { name: '닫기' });
    closeButton.focus();
    await user.keyboard(key);

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '구글로 계속하기' })).toBeInTheDocument();
    expect(signIn).not.toHaveBeenCalled();
  });

  it('제보 링크의 새 창·보안 속성을 유지하고 활성화하면 오류 안내를 닫는다', async () => {
    const user = userEvent.setup();
    const events = renderLoginPage();
    await user.click(screen.getByRole('button', { name: '구글로 계속하기' }));
    const reportLink = screen.getByRole('link', { name: '제보하기' });
    expect(reportLink).toHaveAttribute('href', 'https://pf.kakao.com/_aGxofd');
    expect(reportLink).toHaveAttribute('target', '_blank');
    expect(reportLink).toHaveAttribute('rel', 'noopener noreferrer');
    reportLink.addEventListener('click', (event) => event.preventDefault());
    reportLink.focus();
    await user.keyboard('{Enter}');

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(signIn).not.toHaveBeenCalled();
    expect(events).toEqual([
      { name: 'support_contact_clicked', properties: { source_screen: 'login' } },
    ]);
  });

  it('세션 복구 실패 안내는 직접 로그인 실패로 기록하지 않는다', () => {
    const events = renderLoginPage({ native: true, initialError: true });
    expect(screen.getByRole('alertdialog')).toBeVisible();
    expect(events).toEqual([]);
  });

  it('native 로그인 성공은 기록하고 이동은 인증 상태 경계에 맡긴다', async () => {
    const user = userEvent.setup();
    signIn.mockResolvedValueOnce({
      status: 'SIGNED_IN',
      reviewTransition: 'NONE',
      session: {
        userId: 1,
        sessionId: 'session',
        tokenVersion: 1,
        accessToken: 'test',
        expiresAt: 999999,
      },
    });
    const events = renderLoginPage({ native: true });
    await user.click(screen.getByRole('button', { name: '구글로 계속하기' }));
    await waitFor(() => expect(events).toHaveLength(2));
    expect(flow.replace).not.toHaveBeenCalled();
    expect(signIn).toHaveBeenCalledWith({ provider: 'google' });
    expect(events[1]).toEqual({
      name: 'login_completed',
      properties: { method: 'google', is_new_user: false },
    });
  });

  it('전송이 실패해도 문의를 열고 다른 수단으로 재시도할 수 있다', async () => {
    const user = userEvent.setup();
    signIn
      .mockResolvedValueOnce({ status: 'ERROR', code: 'NETWORK', retryable: true })
      .mockResolvedValueOnce({ status: 'ERROR', code: 'invalid', retryable: false });
    const events = renderLoginPage({ native: true, failCapture: true });
    await user.click(screen.getByRole('button', { name: '구글로 계속하기' }));
    const reportLink = await screen.findByRole('link', { name: '제보하기' });
    reportLink.addEventListener('click', (event) => event.preventDefault());
    await user.click(reportLink);
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '애플로 계속하기' }));
    expect(await screen.findByRole('alertdialog')).toBeVisible();
    expect(events).toEqual([
      { name: 'login_started', properties: { method: 'google' } },
      {
        name: 'login_failed',
        properties: {
          method: 'google',
          error_type: 'error',
          error_code: 'NETWORK',
          retryable: true,
        },
      },
      { name: 'support_contact_clicked', properties: { source_screen: 'login' } },
      { name: 'login_started', properties: { method: 'apple' } },
      { name: 'login_failed', properties: { method: 'apple', error_type: 'error' } },
    ]);
  });

  it('로그인 요청 예외는 오류 원문 없이 해당 수단의 일시 오류로 기록한다', async () => {
    const user = userEvent.setup();
    signIn.mockRejectedValueOnce(new Error('브리지 예외'));
    const events = renderLoginPage({ native: true });
    await user.click(screen.getByRole('button', { name: '애플로 계속하기' }));
    expect(await screen.findByRole('alertdialog')).toBeVisible();
    expect(events).toStrictEqual([
      { name: 'login_started', properties: { method: 'apple' } },
      { name: 'login_failed', properties: { method: 'apple', error_type: 'unavailable' } },
    ]);
  });

  it('브리지 BUSY 안내는 로그인 실패로 집계하지 않는다', async () => {
    const user = userEvent.setup();
    signIn.mockResolvedValueOnce({ status: 'ERROR', code: 'BUSY', retryable: true });
    const events = renderLoginPage({ native: true });
    await user.click(screen.getByRole('button', { name: '구글로 계속하기' }));
    expect(await screen.findByRole('alertdialog')).toBeVisible();
    expect(events).toEqual([{ name: 'login_started', properties: { method: 'google' } }]);
  });
});

it.each([false, true])(
  '정상 로그인 버튼만 최초 준비로 전달한다 (초기 복구 오류=%s)',
  (initialError) => {
    const cleanup = vi.fn<() => void>();
    const publishStartupContent = vi.fn<StartupContentPublisher>(() => cleanup);
    renderLoginPage({ native: true, initialError, publishStartupContent });
    expect(publishStartupContent.mock.calls).toEqual(initialError ? [] : [['ready']]);
  },
);

it('로그인을 시작하면 버튼의 준비 신호를 폐기한다', async () => {
  const user = userEvent.setup();
  signIn.mockReturnValueOnce(new Promise(() => {}));
  const cleanup = vi.fn<() => void>();
  const publishStartupContent = vi.fn<StartupContentPublisher>(() => cleanup);
  renderLoginPage({ native: true, publishStartupContent });
  await user.click(screen.getByRole('button', { name: '구글로 계속하기' }));
  expect(cleanup).toHaveBeenCalledTimes(1);
});
