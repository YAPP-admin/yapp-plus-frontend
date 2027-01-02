import type * as Auth from '@/features/auth';
import userEvent from '@testing-library/user-event';
import { configureAnalyticsCapture, type AnalyticsEvent } from '@/shared/lib/analytics/capture';
import type { CompleteSignupInput } from '@yapp-plus/app-bridge';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SignupPage } from './signup-page';

const flow = vi.hoisted(() => ({
  push: vi.fn<(activityName: string, params: object) => void>(),
  replace: vi.fn<(activityName: string, params: object) => void>(),
}));
const auth = vi.hoisted(() => {
  type TestSession = {
    isNative: boolean;
    phase: 'BROWSER' | 'LOADING' | 'SIGNED_OUT' | 'SIGNED_IN' | 'UNAVAILABLE';
  };
  const state: { callbacks: Auth.NativeAuthCallbacks; pending: boolean } = {
    callbacks: {},
    pending: false,
  };
  const signupMutate = vi.fn<(input: CompleteSignupInput) => void>();
  type TestMutation = { isPending: boolean; mutate: typeof signupMutate };

  return {
    state,
    signupMutate,
    useNativeSignupMutation: vi.fn<(callbacks?: Auth.NativeAuthCallbacks) => TestMutation>(
      (callbacks = {}) => {
        state.callbacks = callbacks;

        return { isPending: state.pending, mutate: signupMutate };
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
  ...(await importOriginal<typeof Auth>()),
  ...auth,
}));

function SignupHarness() {
  const [step, setStep] = useState<'name' | 'phone'>('name');

  return (
    <SignupPage
      step={step}
      onPhoneStep={() => setStep('phone')}
      onNameStep={() => setStep('name')}
    />
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  auth.state.pending = false;
  auth.signupMutate.mockReset();
  auth.useNativeAuthSession.mockReturnValue({ isNative: false, phase: 'BROWSER' });
});

function renderSignupPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  const events: AnalyticsEvent[] = [];
  configureAnalyticsCapture(queryClient, (event) => events.push(event));
  render(
    <QueryClientProvider client={queryClient}>
      <SignupHarness />
    </QueryClientProvider>,
  );

  return events;
}

async function goToPhoneStep(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByRole('textbox', { name: '이름을 입력해 주세요' }), '김야뿌');
  await user.click(screen.getByRole('button', { name: '다음' }));

  return waitFor(() => screen.getByRole('textbox', { name: '휴대폰 번호를 입력해 주세요' }));
}

describe('SignupPage', () => {
  it('서버의 휴대폰 오류를 입력에 연결하고 수정하면 해제한다', async () => {
    const user = userEvent.setup();
    auth.useNativeAuthSession.mockReturnValue({ isNative: true, phase: 'SIGNED_OUT' });
    auth.signupMutate.mockImplementation(() =>
      auth.state.callbacks.onFailure?.({
        status: 'ERROR',
        code: 'INVALID_INPUT',
        retryable: false,
        fieldErrors: [{ field: 'phoneNumber', code: 'INVALID_FORMAT' }],
      }),
    );
    const events = renderSignupPage();
    const phone = await goToPhoneStep(user);
    await user.type(phone, '010');
    await user.click(screen.getByRole('button', { name: '다음' }));
    await waitFor(() => expect(phone).toHaveAttribute('aria-invalid', 'true'));
    expect(phone).toHaveAccessibleDescription('휴대폰 번호 형식을 확인해 주세요.');
    expect(events).toEqual([{ name: 'signup_step_completed', properties: { step: 'name' } }]);
    await user.clear(phone);
    await user.type(phone, '010-1234-5678');
    expect(phone).not.toHaveAttribute('aria-invalid', 'true');
    expect(screen.queryByText('휴대폰 번호 형식을 확인해 주세요.')).not.toBeInTheDocument();
  });

  it('이름과 휴대폰 오류가 함께 오면 이름부터 수정하고 휴대폰 오류를 보존한다', async () => {
    const user = userEvent.setup();
    auth.useNativeAuthSession.mockReturnValue({ isNative: true, phase: 'SIGNED_OUT' });
    auth.signupMutate.mockImplementation(() =>
      auth.state.callbacks.onFailure?.({
        status: 'ERROR',
        code: 'INVALID_INPUT',
        retryable: false,
        fieldErrors: [
          { field: 'name', code: 'TOO_LONG' },
          { field: 'phoneNumber', code: 'ALREADY_EXISTS' },
        ],
      }),
    );
    const events = renderSignupPage();
    const phone = await goToPhoneStep(user);
    await user.type(phone, '010-1234-5678');
    await user.click(screen.getByRole('button', { name: '다음' }));
    const name = await screen.findByRole('textbox', { name: '이름을 입력해 주세요' });
    expect(name).toHaveAccessibleDescription('이름이 너무 길어요.');
    expect(name).toHaveFocus();
    await user.clear(name);
    await user.type(name, '수정 이름');
    await user.click(screen.getByRole('button', { name: '다음' }));
    await waitFor(() =>
      expect(
        screen.getByRole('textbox', { name: '휴대폰 번호를 입력해 주세요' }),
      ).toHaveAccessibleDescription('이미 사용 중인 휴대폰 번호입니다.'),
    );
    expect(auth.signupMutate).toHaveBeenCalledTimes(1);
    expect(events).toEqual([
      { name: 'signup_step_completed', properties: { step: 'name' } },
      { name: 'signup_step_completed', properties: { step: 'name' } },
    ]);
  });

  it('제목으로 이름 입력창을 안내한다', () => {
    renderSignupPage();

    expect(
      screen.getByRole('heading', { level: 1, name: '이름을 입력해 주세요' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: '이름을 입력해 주세요' })).toHaveAttribute(
      'placeholder',
      '본인 이름을 입력해 주세요',
    );
  });

  it('이름을 입력해야 다음 버튼을 누를 수 있다', async () => {
    const user = userEvent.setup();
    const events = renderSignupPage();
    const input = screen.getByRole('textbox', { name: '이름을 입력해 주세요' });
    const next = screen.getByRole('button', { name: '다음' });

    expect(next).toBeDisabled();

    await user.type(input, '   ');
    expect(next).toBeDisabled();

    await user.type(input, '{Enter}');
    expect(events).toEqual([]);
    await user.clear(input);
    await user.type(input, '김야뿌');
    expect(next).toBeEnabled();
  });

  it('가입 요청 중에는 진행 상태를 표시하고 다음 제출을 막는다', async () => {
    const user = userEvent.setup();
    auth.useNativeAuthSession.mockReturnValue({ isNative: true, phase: 'SIGNED_OUT' });
    auth.state.pending = true;
    renderSignupPage();
    const input = screen.getByRole('textbox', { name: '이름을 입력해 주세요' });
    await user.type(input, '김야뿌');

    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /다음/ })).toBeDisabled();
  });

  it('이름 다음에 휴대폰 번호 입력 단계를 표시한다', async () => {
    const user = userEvent.setup();
    renderSignupPage();
    const phone = await goToPhoneStep(user);

    expect(
      screen.getByRole('heading', { level: 1, name: '휴대폰 번호를 입력해 주세요' }),
    ).toBeInTheDocument();
    expect(phone).toHaveFocus();
    expect(phone).toHaveAttribute('type', 'tel');
    expect(screen.getByRole('button', { name: '다음' })).toBeDisabled();

    await user.type(phone, '010-1234-5678');
    expect(screen.getByRole('button', { name: '다음' })).toBeEnabled();
  });

  it('휴대폰 번호를 입력하고 다음을 누르면 승인 대기 화면으로 이동한다', async () => {
    const user = userEvent.setup();
    const events = renderSignupPage();
    const phone = await goToPhoneStep(user);
    expect(flow.push).not.toHaveBeenCalled();

    await user.type(phone, '010-1234-5678');
    await user.click(screen.getByRole('button', { name: '다음' }));
    await waitFor(() => expect(flow.push).toHaveBeenCalledWith('SignupStatus', {}));
    expect(events).toEqual([{ name: 'signup_step_completed', properties: { step: 'name' } }]);
  });

  it('native 가입 요청을 전달하고 성공하면 완료 화면으로 이동한다', async () => {
    const user = userEvent.setup();
    auth.useNativeAuthSession.mockReturnValue({
      isNative: true,
      phase: 'SIGNED_OUT',
    });
    auth.signupMutate.mockImplementation(() => auth.state.callbacks.onSignedIn?.());
    renderSignupPage();
    const phone = await goToPhoneStep(user);

    await user.type(phone, '010-1234-5678');
    await user.click(screen.getByRole('button', { name: '다음' }));

    await waitFor(() => expect(flow.replace).toHaveBeenCalledWith('SignupComplete', {}));
    await waitFor(() =>
      expect(auth.signupMutate).toHaveBeenCalledWith({
        name: '김야뿌',
        phoneNumber: '010-1234-5678',
      }),
    );
  });
});
