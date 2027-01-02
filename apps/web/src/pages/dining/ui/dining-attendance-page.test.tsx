/** 생성 Mutation으로 수정 초안·실패 보존·마감 차단을 검증하며 탐색은 Stackflow 통합 테스트에서 확인합니다. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SnackbarProvider } from '@yapp-plus/ui';
import { detail6QueryKey } from '@yapp-plus/api/generated';
import { afterEach, expect, it, vi } from 'vitest';
import { expectControlEnabled } from '@/shared/testing/expect-control-enabled';
import { http, HttpResponse } from 'msw';
import { apiBaseUrl, server } from '@/mocks/server';
import { configureAnalyticsCapture, type AnalyticsEvent } from '@/shared/lib/analytics/capture';
import { nativeSessionQueryKey } from '@/features/auth';
import { DiningAttendancePage } from './dining-attendance-page';

vi.mock('@/app/navigation/back-button', () => ({
  BackButton: () => <button type="button">뒤로가기</button>,
}));
const onOpenChange = vi.fn<(open: boolean) => void>();
const submitted = vi.fn<(message: string) => void>();
function mount(
  response: 'ATTENDING' | 'NOT_ATTENDING' | 'UNANSWERED' = 'ATTENDING',
  closed = false,
  { initialData = false }: { initialData?: boolean } = {},
) {
  vi.stubEnv('VITE_API_MOCKING', 'true');
  const deadline = new Date(Date.now() + (closed ? -1 : 1) * 60_000).toISOString();
  const dining = {
    afterpartyId: 42,
    title: '서버 회식',
    content: '안내',
    startsAt: new Date(Date.now() + 86_400_000).toISOString(),
    deadline,
    state: closed ? 'CLOSED' : 'OPEN',
    response,
    hyperlink: null,
    settlementOpen: false,
    attendingCount: response === 'UNANSWERED' ? null : 7,
  };
  server.use(http.get(`${apiBaseUrl}/api/afterparties/42`, () => HttpResponse.json(dining)));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const events: AnalyticsEvent[] = [];
  client.setQueryData(nativeSessionQueryKey, { status: 'SIGNED_IN', session: { userId: 1 } });

  if (initialData) {
    client.setQueryData(
      detail6QueryKey({ baseUrl: apiBaseUrl, path: { afterpartyId: 42 } }),
      dining,
    );
  }
  configureAnalyticsCapture(client, (event) => events.push(event));
  render(
    <QueryClientProvider client={client}>
      <SnackbarProvider>
        <DiningAttendancePage
          open
          onOpenChange={onOpenChange}
          diningId="42"
          onSubmitted={submitted}
        />
      </SnackbarProvider>
    </QueryClientProvider>,
  );

  return { client, dining, events };
}
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  submitted.mockClear();
  onOpenChange.mockClear();
});

it.each(['ATTENDING', 'NOT_ATTENDING'] as const)(
  '기존 %s를 초기 선택하고 반대 응답을 저장한다',
  async (initial) => {
    const user = userEvent.setup();
    const choice = initial === 'ATTENDING' ? 'NOT_ATTENDING' : 'ATTENDING';
    const save = vi.fn<({ request }: { request: Request }) => Promise<Response>>(
      async ({ request }) => {
        expect(await request.json()).toEqual({ response: choice });

        return HttpResponse.json({ response: choice, respondedAt: new Date().toISOString() });
      },
    );
    server.use(http.put(`${apiBaseUrl}/api/afterparties/42/response`, save));
    const { events } = mount(initial);
    expect(
      await screen.findByRole('radio', { name: initial === 'ATTENDING' ? '참석' : '불참' }),
    ).toBeChecked();
    await user.click(screen.getByRole('radio', { name: choice === 'ATTENDING' ? '참석' : '불참' }));
    expect(save).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: '수정' }));
    await vi.waitFor(() =>
      expect(submitted).toHaveBeenCalledWith(
        `${choice === 'ATTENDING' ? '참석' : '불참'}으로 수정했어요`,
      ),
    );
    expect(save).toHaveBeenCalledTimes(1);
    const expectedHoursBeforeClose: unknown = expect.any(Number);
    expect(events).toEqual([
      {
        name: 'dining_rsvp_submitted',
        properties: {
          dining_id: '42',
          response: choice,
          is_edit: true,
          hours_before_close: expectedHoursBeforeClose,
        },
      },
    ]);
  },
);

it('재조회가 원래 응답을 반환해도 수정 중 선택을 덮어쓰지 않는다', async () => {
  const user = userEvent.setup();
  const { client } = mount();
  await user.click(await screen.findByRole('radio', { name: '불참' }));
  await act(() => client.invalidateQueries());
  expect(screen.getByRole('radio', { name: '불참' })).toBeChecked();
  expect(submitted).not.toHaveBeenCalled();
});

it.each([503, 409])('수정 중 %i 실패는 이동하지 않고 선택을 유지한다', async (status) => {
  const user = userEvent.setup();
  server.use(
    http.put(
      `${apiBaseUrl}/api/afterparties/42/response`,
      () => new HttpResponse(null, { status }),
    ),
  );
  const { events } = mount();
  await user.click(await screen.findByRole('radio', { name: '불참' }));
  await user.click(screen.getByRole('button', { name: '수정' }));
  expect(
    await screen.findByText(
      status === 409
        ? '참석 조사가 마감되었어요.'
        : '저장하지 못했어요. 선택을 확인하고 다시 제출해 주세요.',
    ),
  ).toBeVisible();
  expect(screen.getByRole('radio', { name: '불참' })).toBeChecked();
  expect(events).toEqual([]);
  expectControlEnabled(screen.getByRole('button', { name: '수정' }), status !== 409);
  expect(submitted).not.toHaveBeenCalled();
});

it('미응답 직접 진입은 빈 선택으로 시작한다', async () => {
  mount('UNANSWERED');
  expect(await screen.findByRole('button', { name: '제출하기' })).toBeDisabled();
  expect(screen.getByRole('radio', { name: '참석' })).not.toBeChecked();
  expect(screen.getByRole('radio', { name: '불참' })).not.toBeChecked();
});

it('마감된 수정 URL은 입력 없이 안내를 표시하고 Esc로 닫는다', async () => {
  const user = userEvent.setup();
  const { events } = mount('ATTENDING', true);
  expect(await screen.findByText(/기한이 지났어요/)).toBeVisible();
  expect(screen.queryByRole('radio')).not.toBeInTheDocument();
  await user.keyboard('{Escape}');
  expect(events).toEqual([]);
  expect(onOpenChange.mock.calls[0]?.[0]).toBe(false);
});

it('선택 후 마감 시각이 지나면 서버 요청 전에 입력을 잠근다', async () => {
  const user = userEvent.setup();
  const save = vi.fn<() => Response>(() => HttpResponse.json({ respondedAt: null }));
  server.use(http.put(`${apiBaseUrl}/api/afterparties/42/response`, save));
  const { dining, events } = mount('ATTENDING', false, { initialData: true });
  await user.click(await screen.findByRole('radio', { name: '불참' }));
  vi.spyOn(Date, 'now').mockReturnValue(Date.parse(dining.deadline) + 1);
  await user.click(screen.getByRole('button', { name: '수정' }));
  expect(await screen.findByText('참석 조사가 마감되었어요.')).toBeVisible();
  expect(screen.getByRole('button', { name: '수정' })).toBeDisabled();
  expect(events).toEqual([]);
  expect(save).not.toHaveBeenCalled();
});

it('수정 시트는 예약 안내와 뒤풀이 용어, 실제 한국 시작 시간을 표시한다', async () => {
  vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-12-10T09:30:00Z'));
  mount('ATTENDING', false, { initialData: true });
  expect(await screen.findByRole('dialog', { name: '참석 여부 수정' })).toBeInTheDocument();
  expect(await screen.findByRole('form', { name: '뒤풀이 참여 여부' })).toBeInTheDocument();
  expect(screen.getByText('사전 조사 인원을 기준으로 식당을 예약해요')).toBeVisible();
  expect(screen.getByRole('radiogroup', { name: '뒤풀이 18:30' })).toBeInTheDocument();
  expect(screen.queryByText(/회식/)).not.toBeInTheDocument();
});

it('저장 중에는 선택과 중복 제출을 막고 성공은 한 번만 알린다', async () => {
  let release: (() => void) | undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const save = vi.fn<() => Promise<Response>>(async () => {
    await gate;

    return HttpResponse.json({ response: 'NOT_ATTENDING', respondedAt: new Date().toISOString() });
  });
  server.use(http.put(`${apiBaseUrl}/api/afterparties/42/response`, save));
  mount('ATTENDING', false, { initialData: true });
  const user = userEvent.setup();
  await user.click(await screen.findByRole('radio', { name: '불참' }));
  const button = screen.getByRole('button', { name: '수정' });
  await user.dblClick(button);
  expect(button).toBeDisabled();
  expect(screen.getByRole('radio', { name: '참석' })).toBeDisabled();
  expect(save).toHaveBeenCalledTimes(1);
  release?.();
  await vi.waitFor(() => expect(submitted).toHaveBeenCalledTimes(1));
});

it('저장 요청 중 계정이 바뀌면 이전 응답을 새 계정에 기록하지 않는다', async () => {
  const user = userEvent.setup();
  const { client, events } = mount();
  server.use(
    http.put(`${apiBaseUrl}/api/afterparties/42/response`, () => {
      client.setQueryData(nativeSessionQueryKey, { status: 'SIGNED_IN', session: { userId: 2 } });

      return HttpResponse.json({ respondedAt: null });
    }),
  );
  await user.click(await screen.findByRole('radio', { name: '불참' }));
  await user.click(screen.getByRole('button', { name: '수정' }));
  await vi.waitFor(() => expect(submitted).toHaveBeenCalledTimes(1));
  expect(events).toEqual([]);
});
