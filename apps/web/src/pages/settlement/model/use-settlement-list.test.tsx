/** 기존 API의 커서 종료·실패 시 부분 합계 차단·바깥 목록 범위를 검증합니다. */
import { Suspense, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SettlementListLivePage } from '../ui/settlement-list-live-page';
import { http, HttpResponse } from 'msw';
import { expect, it, vi } from 'vitest';
import { apiBaseUrl, server } from '@/mocks/server';
import { getSettlementListRows, parseSettlementListSelection } from './settlement-list';
import { useSettlementList } from './use-settlement-list';

vi.mock('@/features/auth', () => ({
  useNativeAuthSession: () => ({ phase: 'SIGNED_IN', apiOptions: {} }),
}));
vi.mock('@/app/navigation/back-button', () => ({ BackButton: () => <button>뒤로가기</button> }));
vi.mock('@/app/navigation/activity-link', () => ({
  ActivityLink: ({ children }: { children: ReactNode }) => <a href="/my/settlements">{children}</a>,
}));
const party = (id: number) => ({
  afterpartyId: id,
  title: `회식${id}`,
  startsAt: '2026-12-01T10:00:00Z',
});
const item = (
  id: number,
  amount: number,
  status: 'PAID' | 'UNPAID' | null = 'UNPAID',
  isMe = false,
) => ({
  settlementId: id,
  creatorUserId: isMe ? 1 : 2,
  isMe,
  myAmount: amount,
  paymentStatus: status,
  bank: null,
  accountNumber: null,
  accountHolder: null,
});
function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return renderHook(() => useSettlementList(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>
        <Suspense fallback={null}>{children}</Suspense>
      </QueryClientProvider>
    ),
  });
}
it('다음 커서가 없으면 한 번 조회하고 본인 납부액과 정산자 요약을 분류한다', async () => {
  const cursors: (string | null)[] = [];
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties`, () =>
      HttpResponse.json({ items: [party(42)], nextCursor: null }),
    ),
    http.get(`${apiBaseUrl}/api/afterparties/42/settlements`, ({ request }) => {
      cursors.push(new URL(request.url).searchParams.get('cursor'));
      return HttpResponse.json({
        items: [item(1, 100), item(2, 200, 'PAID'), item(3, 0, null, true), item(4, 500, null)],
        nextCursor: null,
      });
    }),
    http.get(`${apiBaseUrl}/api/afterparties/42/settlements/3/summary`, () =>
      HttpResponse.json({ debtorCount: 3, paidCount: 1 }),
    ),
  );
  const { result } = mount();
  await waitFor(() => expect(result.current?.entries).toHaveLength(3));
  expect(cursors).toEqual([null]);
  expect(
    getSettlementListRows(result.current.entries, result.current.userId, 'send')[0],
  ).toMatchObject({ completed: false, detail: '남은 금액 100원' });
  expect(
    getSettlementListRows(result.current.entries, result.current.userId, 'receive')[0],
  ).toMatchObject({ completed: false, detail: '1/3명 송금' });
});
it('중간 페이지 실패는 부분 합계 대신 오류 경계로 이동하고 재시도로 복구한다', async () => {
  let fail = true;
  const cursors: (string | null)[] = [];
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties`, () =>
      HttpResponse.json({ items: [party(42), party(43)], nextCursor: null }),
    ),
    http.get(`${apiBaseUrl}/api/afterparties/42/settlements`, ({ request }) => {
      const cursor = new URL(request.url).searchParams.get('cursor');
      cursors.push(cursor);
      if (cursor && fail) {
        return new HttpResponse(null, { status: 503 });
      }
      return HttpResponse.json({
        items: [item(cursor ? 2 : 1, cursor ? 200 : 100)],
        nextCursor: cursor ? null : 'tail',
      });
    }),
    http.get(`${apiBaseUrl}/api/afterparties/43/settlements`, () =>
      HttpResponse.json({ items: [item(9, 55, 'PAID')], nextCursor: null }),
    ),
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <SettlementListLivePage
        selection={parseSettlementListSelection({})}
        onSelectionChange={() => {}}
      />
    </QueryClientProvider>,
  );
  expect(
    await screen.findByRole('heading', { name: '정산 목록을 불러오지 못했어요.' }),
  ).toBeVisible();
  expect(screen.queryByText('남은 금액 100원')).toBeNull();
  expect(screen.getByRole('button', { name: '뒤로가기' })).toBeVisible();
  fail = false;
  await userEvent.click(screen.getByRole('button', { name: '다시 시도' }));
  expect(await screen.findByText('남은 금액 300원')).toBeVisible();
  expect(screen.getByText('남은 금액 0원')).toBeVisible();
  expect(cursors).toEqual([null, 'tail', null, 'tail']);
});

it('바깥 목록의 다음 페이지를 불러오기 전에는 그 뒤풀이 정산을 조회하지 않는다', async () => {
  const read = vi.fn<(id: unknown) => void>();
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties`, ({ request }) =>
      HttpResponse.json(
        new URL(request.url).searchParams.has('cursor')
          ? { items: [party(43)], nextCursor: null }
          : { items: [party(42)], nextCursor: 'next' },
      ),
    ),
    http.get(`${apiBaseUrl}/api/afterparties/:id/settlements`, ({ params }) => {
      read(params.id);
      return HttpResponse.json({ items: [], nextCursor: null });
    }),
  );
  const { result } = mount();
  await waitFor(() => expect(result.current?.groups[0]?.isSuccess).toBe(true));
  expect(read.mock.calls).toEqual([['42']]);
  await act(async () => {
    await result.current.parties.fetchNextPage();
  });
  await waitFor(() => expect(result.current.groups[1]?.isSuccess).toBe(true));
  expect(read.mock.calls).toEqual([['42'], ['43']]);
});

it('회식별 정산 갱신 실패는 마지막에 완전히 조회한 목록을 유지한다', async () => {
  const url = `${apiBaseUrl}/api/afterparties/42/settlements`;
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties`, () =>
      HttpResponse.json({ items: [party(42)], nextCursor: null }),
    ),
    http.get(url, () => HttpResponse.json({ items: [item(1, 100)], nextCursor: null })),
  );
  const { result } = mount();
  await waitFor(() => expect(result.current?.entries).toHaveLength(1));
  const entries = result.current.entries;
  server.use(http.get(url, () => new HttpResponse(null, { status: 500 })));
  await act(() => result.current.groups[0]?.refetch());
  await waitFor(() => expect(result.current.groups[0]?.isError).toBe(true));
  expect(result.current.entries).toEqual(entries);
});
