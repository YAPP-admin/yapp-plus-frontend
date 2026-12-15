import type * as AuthFeature from '@/features/auth';
import type { AuthAnalyticsEvent, NativeAuthCallbacks } from '@/features/auth';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { LoginPage } from './login-page';

const flow = vi.hoisted(() => ({
  push: vi.fn<(activityName: string, params: object) => void>(),
  replace: vi.fn<(activityName: string, params: object) => void>(),
}));
const auth = vi.hoisted(() => {
  type TestSession = {
    isNative: boolean;
    phase: 'BROWSER' | 'LOADING' | 'SIGNED_OUT' | 'SIGNED_IN' | 'UNAVAILABLE';
  };
  const state: { callbacks: NativeAuthCallbacks } = { callbacks: {} };
  const signInMutate = vi.fn<(input: 'apple' | 'google') => void>();
  type TestMutation = { isPending: boolean; mutate: typeof signInMutate };
  return {
    state,
    signInMutate,
    capture: vi.fn<(event: AuthAnalyticsEvent) => void>(),
    isVerifiedLoginError: vi.fn<() => boolean>(() => false),
    useNativeSignInMutation: vi.fn<(callbacks?: NativeAuthCallbacks) => TestMutation>(
      (callbacks = {}) => {
        state.callbacks = callbacks;
        return { isPending: false, mutate: signInMutate };
      },
    ),
    useNativeAuthSession: vi.fn<() => TestSession>(() => ({
      isNative: false,
      phase: 'BROWSER' as const,
    })),
  };
});
vi.mock('@stackflow/react', () => ({ useFlow: () => flow }));
vi.mock('@/features/auth', async (importOriginal) => ({
  ...(await importOriginal<typeof AuthFeature>()),
  ...auth,
  useAuthAnalytics: () => auth.capture,
}));
beforeEach(() => vi.clearAllMocks());

function renderLoginPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  return render(
    <QueryClientProvider client={queryClient}>
      <LoginPage />
    </QueryClientProvider>,
  );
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

  it('마스코트 일러스트 이미지를 렌더링한다', () => {
    renderLoginPage();
    const illust = screen.getByRole('img', { name: '노트북으로 작업 중인 부엉이 캐릭터' });
    expect(illust).toBeInTheDocument();
  });

  it('일반 브라우저에서 애플 로그인은 앱 안내를 표시한다', () => {
    renderLoginPage();
    fireEvent.click(screen.getByRole('button', { name: '애플로 계속하기' }));
    expect(screen.getByText(/YAPP\+ 앱에서 이용할 수 있어요/)).toBeInTheDocument();
  });

  it('일반 브라우저에서 구글 로그인은 앱 안내를 표시한다', () => {
    renderLoginPage();
    expect(
      screen.queryByRole('heading', { name: '앗, 오류가 발생했어요!' }),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '구글로 계속하기' }));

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
    expect(auth.signInMutate).not.toHaveBeenCalled();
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
    expect(auth.signInMutate).not.toHaveBeenCalled();
  });

  it('제보 링크의 새 창·보안 속성을 유지하고 활성화하면 오류 안내를 닫는다', async () => {
    const user = userEvent.setup();
    renderLoginPage();
    await user.click(screen.getByRole('button', { name: '구글로 계속하기' }));
    const reportLink = screen.getByRole('link', { name: '제보하기' });
    expect(reportLink).toHaveAttribute('href', 'https://pf.kakao.com/_aGxofd');
    expect(reportLink).toHaveAttribute('target', '_blank');
    expect(reportLink).toHaveAttribute('rel', 'noopener noreferrer');
    reportLink.focus();
    await user.keyboard('{Enter}');

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(auth.signInMutate).not.toHaveBeenCalled();
  });

  it('native 로그인 요청을 전달하고 성공해도 화면 이동은 인증 상태 경계에 맡긴다', () => {
    auth.useNativeAuthSession.mockReturnValue({
      isNative: true,
      phase: 'SIGNED_OUT',
    });
    auth.signInMutate.mockImplementation(() => auth.state.callbacks.onSignedIn?.());
    renderLoginPage();

    fireEvent.click(screen.getByRole('button', { name: '구글로 계속하기' }));

    expect(flow.replace).not.toHaveBeenCalled();
    expect(auth.signInMutate).toHaveBeenCalledWith('google');
  });

  it.each([
    [
      true,
      { status: 'ERROR', code: 'NETWORK', retryable: true } as const,
      { method: 'google', error_type: 'error', error_code: 'NETWORK', retryable: true },
    ],
    [
      false,
      { status: 'ERROR', code: 'INVALID_RESPONSE', retryable: false } as const,
      { method: 'google', error_type: 'error' },
    ],
    [
      false,
      { status: 'UNAVAILABLE', code: 'NETWORK', retryable: true } as const,
      { method: 'google', error_type: 'unavailable' },
    ],
    [false, undefined, { method: 'google', error_type: 'unknown' }],
  ])('로그인 실패의 검증 여부 %s에 맞는 속성만 전송한다', (verified, result, properties) => {
    auth.useNativeAuthSession.mockReturnValue({ isNative: true, phase: 'SIGNED_OUT' });
    auth.isVerifiedLoginError.mockReturnValue(verified);
    auth.signInMutate.mockImplementation(() => auth.state.callbacks.onFailure?.(result));
    renderLoginPage();
    fireEvent.click(screen.getByRole('button', { name: '구글로 계속하기' }));
    expect(auth.capture).toHaveBeenCalledWith({ name: 'login_failed', properties });
    expect(screen.getByRole('alertdialog')).toBeVisible();
    fireEvent.click(screen.getByRole('link', { name: '제보하기' }));
    expect(auth.capture).toHaveBeenLastCalledWith({
      name: 'support_contact_clicked',
      properties: { source_screen: 'login' },
    });
  });
});
