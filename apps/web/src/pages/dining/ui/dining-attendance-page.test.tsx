/** 생성 Mutation으로 수정 초안·실패 보존·마감 차단을 검증하며 탐색은 Stackflow 통합 테스트에서 확인합니다. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SnackbarProvider } from '@yapp-plus/ui';
import { afterEach, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { apiBaseUrl, server } from '@/mocks/server';
import { DiningAttendancePage } from './dining-attendance-page';

vi.mock('@/app/navigation/back-button', () => ({ BackButton: () => <button>뒤로가기</button> }));
const submitted = vi.fn<(message: string) => void>();
function mount(
  response: 'ATTENDING' | 'NOT_ATTENDING' | 'UNANSWERED' = 'ATTENDING',
  closed = false,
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
    attendingCount: response === 'UNANSWERED' ? null : 7,
  };
  server.use(http.get(`${apiBaseUrl}/api/afterparties/42`, () => HttpResponse.json(dining)));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <SnackbarProvider>
        <DiningAttendancePage diningId="42" onSubmitted={submitted} />
      </SnackbarProvider>
    </QueryClientProvider>,
  );
  return { client, dining };
}
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  submitted.mockClear();
});

it.each(['ATTENDING', 'NOT_ATTENDING'] as const)(
  '기존 %s를 초기 선택하고 반대 응답을 저장한다',
  async (initial) => {
    const choice = initial === 'ATTENDING' ? 'NOT_ATTENDING' : 'ATTENDING';
    const save = vi.fn<({ request }: { request: Request }) => Promise<Response>>(
      async ({ request }) => {
        expect(await request.json()).toEqual({ response: choice });
        return HttpResponse.json({ response: choice, respondedAt: new Date().toISOString() });
      },
    );
    server.use(http.put(`${apiBaseUrl}/api/afterparties/42/response`, save));
    mount(initial);
    expect(
      await screen.findByRole('radio', { name: initial === 'ATTENDING' ? '참석' : '불참' }),
    ).toBeChecked();
    await userEvent.click(
      screen.getByRole('radio', { name: choice === 'ATTENDING' ? '참석' : '불참' }),
    );
    expect(save).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: '수정' }));
    await vi.waitFor(() =>
      expect(submitted).toHaveBeenCalledWith(
        `${choice === 'ATTENDING' ? '참석' : '불참'}으로 수정했어요`,
      ),
    );
    expect(save).toHaveBeenCalledTimes(1);
  },
);

it('재조회가 원래 응답을 반환해도 수정 중 선택을 덮어쓰지 않는다', async () => {
  const { client } = mount();
  await userEvent.click(await screen.findByRole('radio', { name: '불참' }));
  await act(() => client.invalidateQueries());
  expect(screen.getByRole('radio', { name: '불참' })).toBeChecked();
  expect(submitted).not.toHaveBeenCalled();
});

it.each([503, 409])('수정 중 %i 실패는 이동하지 않고 선택을 유지한다', async (status) => {
  server.use(
    http.put(
      `${apiBaseUrl}/api/afterparties/42/response`,
      () => new HttpResponse(null, { status }),
    ),
  );
  mount();
  await userEvent.click(await screen.findByRole('radio', { name: '불참' }));
  await userEvent.click(screen.getByRole('button', { name: '수정' }));
  expect(
    await screen.findByText(
      status === 409
        ? '참석 조사가 마감되었어요.'
        : '저장하지 못했어요. 선택을 확인하고 다시 제출해 주세요.',
    ),
  ).toBeVisible();
  expect(screen.getByRole('radio', { name: '불참' })).toBeChecked();
  expect(screen.getByRole('button', { name: '수정' })).toHaveProperty('disabled', status === 409);
  expect(submitted).not.toHaveBeenCalled();
});

it('미응답 직접 진입은 빈 선택으로 시작한다', async () => {
  mount('UNANSWERED');
  expect(await screen.findByRole('button', { name: '제출하기' })).toBeDisabled();
  expect(screen.getByRole('radio', { name: '참석' })).not.toBeChecked();
  expect(screen.getByRole('radio', { name: '불참' })).not.toBeChecked();
});

it('마감된 수정 URL은 입력 없이 안내와 뒤로가기를 제공한다', async () => {
  mount('ATTENDING', true);
  expect(await screen.findByRole('heading', { name: '참석 조사가 마감되었어요.' })).toBeVisible();
  expect(screen.queryByRole('radio')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: '뒤로가기' })).toBeEnabled();
});

it('선택 후 마감 시각이 지나면 서버 요청 전에 입력을 잠근다', async () => {
  const save = vi.fn<() => Response>(() => HttpResponse.json({ respondedAt: null }));
  server.use(http.put(`${apiBaseUrl}/api/afterparties/42/response`, save));
  const { dining } = mount();
  await userEvent.click(await screen.findByRole('radio', { name: '불참' }));
  vi.spyOn(Date, 'now').mockReturnValue(Date.parse(dining.deadline) + 1);
  await userEvent.click(screen.getByRole('button', { name: '수정' }));
  expect(await screen.findByText('참석 조사가 마감되었어요.')).toBeVisible();
  expect(screen.getByRole('button', { name: '수정' })).toBeDisabled();
  expect(save).not.toHaveBeenCalled();
});
