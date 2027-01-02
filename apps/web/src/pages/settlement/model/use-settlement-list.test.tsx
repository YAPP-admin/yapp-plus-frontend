/** 뒤풀이별 전체 정산 요청과 합계·실패 복구·바깥 목록 범위를 검증합니다. */
import { Suspense, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { summaryOptions } from '@yapp-plus/api/generated';
import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SettlementListLivePage } from '../ui/settlement-list-live-page';
import { http, HttpResponse } from 'msw';
import { assert, expect, it, vi } from 'vitest';
import { pullToRefresh } from '@/shared/testing/pull-to-refresh';
import { apiBaseUrl, server } from '@/mocks/server';
import { getSettlementListRows, parseSettlementListSelection } from './settlement-list';
import { useSettlementList } from './use-settlement-list';
import { useSettlementPayment } from './use-settlement-send';
import { useSettlementSubmission } from './use-settlement-submission';

vi.mock('@/features/auth', () => ({
  useNativeAuthSession: () => ({ phase: 'SIGNED_IN', apiOptions: {} }),
}));
vi.mock('@/app/navigation/back-button', () => ({
  BackButton: () => <button type="button">뒤로가기</button>,
}));
vi.mock('@/app/navigation/activity-link', () => ({
  ActivityLink: ({ children }: { children: ReactNode }) => <a href="/my/settlements">{children}</a>,
}));
const party = (id: number) => ({
  settlementOpen: true,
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
function createWrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });

  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>
        <Suspense fallback={null}>{children}</Suspense>
      </QueryClientProvider>
    );
  };
}

function mount(wrapper = createWrapper()) {
  return renderHook(() => useSettlementList('receive'), { wrapper });
}

it('정산 22건을 한 번에 조회하고 미송금 합계와 정산자 요약을 분류한다', async () => {
  const searches: string[] = [];
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties`, () =>
      HttpResponse.json({ items: [party(42)], nextCursor: null }),
    ),
    http.get(`${apiBaseUrl}/api/afterparties/42/settlements`, ({ request }) => {
      searches.push(new URL(request.url).search);

      return HttpResponse.json({
        items: [
          ...Array.from({ length: 19 }, (_, index) => item(index + 1, 100)),
          item(20, 200, 'PAID'),
          item(21, 0, null, true),
          item(22, 500, null),
        ],
        nextCursor: null,
      });
    }),
    http.get(`${apiBaseUrl}/api/afterparties/42/settlements/21/summary`, () =>
      HttpResponse.json({ debtorCount: 3, paidCount: 1 }),
    ),
  );
  const { result } = mount();
  await waitFor(() => expect(result.current?.entries).toHaveLength(21));
  expect(searches).toEqual(['?all=true']);
  expect(
    getSettlementListRows(result.current.entries, result.current.userId, 'send')[0],
  ).toMatchObject({ completed: false, detail: '남은 금액 1,900원' });
  expect(
    getSettlementListRows(result.current.entries, result.current.userId, 'receive')[0],
  ).toMatchObject({ completed: false, detail: '1/3명 송금' });
});

it('당기면 최신 뒤풀이 정보와 아직 신선한 정산자 요약을 함께 갱신한다', async () => {
  let updated = false;
  const url = `${apiBaseUrl}/api/afterparties`;
  server.use(
    http.get(url, () =>
      HttpResponse.json({
        items: [{ ...party(42), title: updated ? '바뀐 회식' : '기존 회식' }],
        nextCursor: null,
      }),
    ),
    http.get(`${url}/42/settlements`, () =>
      HttpResponse.json({ items: [item(21, 0, null, true)], nextCursor: null }),
    ),
    http.get(`${url}/42/settlements/21/summary`, () =>
      HttpResponse.json({ debtorCount: 3, paidCount: updated ? 2 : 1 }),
    ),
  );
  render(
    <SettlementListLivePage
      selection={parseSettlementListSelection({ tab: 'receive' })}
      onSelectionChange={() => {}}
    />,
    { wrapper: createWrapper() },
  );
  await screen.findByText('1/3명 송금');
  updated = true;
  pullToRefresh(screen.getByText('기존 회식'));
  expect(await screen.findByText('2/3명 송금')).toBeVisible();
  expect(screen.getByText('바뀐 회식')).toBeVisible();
});

it('보낼 돈은 받는 정산의 요약이 실패해도 표시하고 당겨서 갱신한다', async () => {
  const url = `${apiBaseUrl}/api/afterparties`;
  const summary = vi.fn<() => Response>(() => new HttpResponse(null, { status: 503 }));
  let amount = 2000;
  server.use(
    http.get(url, () => HttpResponse.json({ items: [party(42)], nextCursor: null })),
    http.get(`${url}/42/settlements`, () =>
      HttpResponse.json({ items: [item(21, 0, null, true), item(22, amount)], nextCursor: null }),
    ),
    http.get(`${url}/42/settlements/21/summary`, summary),
  );
  render(
    <SettlementListLivePage
      selection={parseSettlementListSelection({ tab: 'send' })}
      onSelectionChange={() => {}}
    />,
    { wrapper: createWrapper() },
  );
  const row = await screen.findByText('남은 금액 2,000원');
  amount = 3000;
  pullToRefresh(row);
  expect(await screen.findByText('남은 금액 3,000원')).toBeVisible();
  expect(summary).not.toHaveBeenCalled();
});

const settlementListView = (tab: 'send' | 'receive') => (
  <SettlementListLivePage
    selection={parseSettlementListSelection({ tab })}
    onSelectionChange={() => {}}
  />
);

it('받을 돈 조회 실패 뒤 보낼 돈 탭으로 바꾸면 정상 목록을 표시한다', async () => {
  const url = `${apiBaseUrl}/api/afterparties`;
  server.use(
    http.get(url, () => HttpResponse.json({ items: [party(42)], nextCursor: null })),
    http.get(`${url}/42/settlements`, () =>
      HttpResponse.json({ items: [item(21, 0, null, true), item(22, 2000)], nextCursor: null }),
    ),
    http.get(`${url}/42/settlements/21/summary`, () => new HttpResponse(null, { status: 503 })),
  );
  const { rerender } = render(settlementListView('receive'), { wrapper: createWrapper() });
  await screen.findByRole('heading', { name: '정산 목록을 불러오지 못했어요.' });
  rerender(settlementListView('send'));
  expect(await screen.findByText('남은 금액 2,000원')).toBeVisible();
});

it('오래된 받을 돈 요약은 탭 복귀에서 유지되고 당길 때 갱신한다', async () => {
  const url = `${apiBaseUrl}/api/afterparties`;
  let paidCount = 1;
  const summary = vi.fn<() => Response>(() => HttpResponse.json({ debtorCount: 3, paidCount }));
  server.use(
    http.get(url, () => HttpResponse.json({ items: [party(42)], nextCursor: null })),
    http.get(`${url}/42/settlements`, () =>
      HttpResponse.json({ items: [item(21, 0, null, true), item(22, 2000)], nextCursor: null }),
    ),
    http.get(`${url}/42/settlements/21/summary`, summary),
  );
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 30_000 } },
  });
  const view = (tab: 'send' | 'receive') => (
    <QueryClientProvider client={client}>
      <SettlementListLivePage
        selection={parseSettlementListSelection({ tab })}
        onSelectionChange={() => {}}
      />
    </QueryClientProvider>
  );
  const { rerender } = render(view('receive'));
  await screen.findByText('1/3명 송금');
  rerender(view('send'));
  await screen.findByText('남은 금액 2,000원');
  const { queryKey } = summaryOptions({ path: { afterpartyId: 42, settlementId: 21 } });
  client.setQueryData(queryKey, (data) => data, { updatedAt: Date.now() - 31_000 });
  paidCount = 2;
  rerender(view('receive'));
  const oldSummary = await screen.findByText('1/3명 송금');
  expect(client.isFetching({ queryKey, exact: true })).toBe(0);
  expect(summary).toHaveBeenCalledOnce();

  pullToRefresh(oldSummary);
  expect(await screen.findByText('2/3명 송금')).toBeVisible();
  expect(summary).toHaveBeenCalledTimes(2);
});

it('공통 정산 목록 오류는 탭 전환으로 재시도하지 않고 재시도 버튼에서 복구한다', async () => {
  const user = userEvent.setup();
  let fail = true;
  const read = vi.fn<() => Response>(() =>
    fail
      ? new HttpResponse(null, { status: 503 })
      : HttpResponse.json({ items: [item(1, 100), item(2, 200)], nextCursor: null }),
  );
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties`, () =>
      HttpResponse.json({ items: [party(42), party(43)], nextCursor: null }),
    ),
    http.get(`${apiBaseUrl}/api/afterparties/42/settlements`, read),
    http.get(`${apiBaseUrl}/api/afterparties/43/settlements`, () =>
      HttpResponse.json({ items: [item(9, 55, 'PAID')], nextCursor: null }),
    ),
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = (tab: 'send' | 'receive') => (
    <QueryClientProvider client={client}>{settlementListView(tab)}</QueryClientProvider>
  );
  const { rerender } = render(view('send'));
  expect(
    await screen.findByRole('heading', { name: '정산 목록을 불러오지 못했어요.' }),
  ).toBeVisible();
  expect(screen.queryByText('남은 금액 0원')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: '뒤로가기' })).toBeVisible();
  rerender(view('receive'));
  expect(screen.getByRole('heading', { name: '정산 목록을 불러오지 못했어요.' })).toBeVisible();
  expect(client.isFetching()).toBe(0);
  expect(read).toHaveBeenCalledOnce();
  rerender(view('send'));
  fail = false;
  await user.click(screen.getByRole('button', { name: '다시 시도' }));
  expect(await screen.findByText('남은 금액 300원')).toBeVisible();
  expect(screen.getByText('남은 금액 0원')).toBeVisible();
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
  expect(result.current.entries).toEqual([]);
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

it('정산 등록과 대상 수정 후 받을 돈 목록의 송금 인원을 갱신한다', async () => {
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties`, () =>
      HttpResponse.json({ items: [party(42)], nextCursor: null }),
    ),
  );
  const wrapper = createWrapper();
  const { result } = mount(wrapper);
  await waitFor(() => expect(result.current?.entries).toEqual([]));
  const { result: create } = renderHook(() => useSettlementSubmission(42, {}), { wrapper });
  const body = {
    bank: 'TOSS' as const,
    accountNumber: '001-234',
    accountHolder: '김야뿌',
    totalAmount: 3000,
    perPersonAmount: 1500,
    recipientUserIds: [2],
  };
  await act(async () => {
    expect(await create.current.submit(body, [])).toBe(true);
  });
  await waitFor(() => expect(result.current.entries[0]?.recipientCount).toBe(1));
  const settlementId = result.current.entries[0]?.settlementId;
  assert.isDefined(settlementId);
  const { result: edit } = renderHook(
    () => useSettlementSubmission(42, {}, { settlementId, expectedRevision: 1 }),
    { wrapper },
  );
  await act(async () => {
    expect(
      await edit.current.submit({ ...body, perPersonAmount: 1000, recipientUserIds: [2, 3] }, []),
    ).toBe(true);
  });
  await waitFor(() => expect(result.current.entries[0]?.recipientCount).toBe(2));
});

it('송금 완료와 되돌리기 후 전체 조회 캐시에서 남은 금액을 갱신한다', async () => {
  const wrapper = createWrapper();
  const { result } = mount(wrapper);
  const remaining = () =>
    getSettlementListRows(result.current.entries, result.current.userId, 'send')[0]?.detail;
  await waitFor(() => expect(remaining()).toBe('남은 금액 50,000원'));
  const { result: payment } = renderHook(() => useSettlementPayment(1, 1), { wrapper });
  async function changeStatus(paymentStatus: 'PAID' | 'UNPAID') {
    await act(async () => {
      await payment.current.mutateAsync({
        path: { afterpartyId: 1, settlementId: 1 },
        body: { paymentStatus },
      });
    });
  }
  await changeStatus('PAID');
  await waitFor(() => expect(remaining()).toBe('남은 금액 16,000원'));
  await changeStatus('UNPAID');
  await waitFor(() => expect(remaining()).toBe('남은 금액 50,000원'));
});
