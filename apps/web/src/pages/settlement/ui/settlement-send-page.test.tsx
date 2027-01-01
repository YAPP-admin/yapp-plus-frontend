/** 생성 API를 통한 완료·취소·되돌리기와 계좌 복사 결과를 사용자 흐름으로 검증합니다. */
import { useState } from 'react';
import type * as AppBridge from '@yapp-plus/app-bridge/web';
import { act, render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SnackbarProvider } from '@yapp-plus/ui';
import { http, HttpResponse } from 'msw';
import { fakeSettlementDetailResponse } from '@yapp-plus/api/generated/faker';
import { afterEach, expect, it, vi } from 'vitest';
import { pullToRefresh } from '@/shared/testing/pull-to-refresh';
import { apiBaseUrl, server } from '@/mocks/server';
import { configureAnalyticsCapture, type AnalyticsEvent } from '@/shared/lib/analytics/capture';
import { ScreenActiveContext } from '@/shared/lib/screen-activity';
import { SettlementSendPage } from './settlement-send-page';

vi.mock('../model/use-settlement-photo-viewer', () => ({
  useSettlementPhotoViewer: () => {
    const [imageId, setImageId] = useState<string | null>(null);

    return { imageId, onSelect: setImageId, onClose: () => setImageId(null) };
  },
}));

const copyClipboard = vi.hoisted(() => vi.fn<(text: string) => Promise<void>>());
vi.mock('@yapp-plus/app-bridge/web', async (importOriginal) => {
  const original = await importOriginal<typeof AppBridge>();
  copyClipboard.mockImplementation(original.copyClipboard);

  return { ...original, copyClipboard };
});
afterEach(() => {
  copyClipboard.mockClear();
});

vi.mock('@/features/auth', () => ({
  useNativeAuthSession: () => ({ phase: 'SIGNED_IN', apiOptions: {} }),
}));
vi.mock('@/app/navigation/back-button', () => ({
  BackButton: () => <button type="button">뒤로가기</button>,
}));
function mount(diningId = '1') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const events: AnalyticsEvent[] = [];
  configureAnalyticsCapture(client, (event) => events.push(event));
  const page = (active: boolean) => (
    <QueryClientProvider client={client}>
      <ScreenActiveContext value={active}>
        <SnackbarProvider>
          <SettlementSendPage diningId={diningId} />
        </SnackbarProvider>
      </ScreenActiveContext>
    </QueryClientProvider>
  );
  const { rerender, unmount } = render(page(true));
  async function refetch() {
    await act(() => client.invalidateQueries());

    // 갱신 실패에도 본문이 그대로여서 화면을 다시 그린 뒤 노출 횟수를 확인합니다.
    rerender(page(true));
  }

  return {
    user: userEvent.setup(),
    client,
    events,
    unmount,
    refetch,
    setActive: (active: boolean) => rerender(page(active)),
  };
}

it('송금 화면을 당기면 최신 목록에서 빠진 상세를 재조회하지 않는다', async () => {
  mount();
  await screen.findByText('50,000원');
  const detail = vi.fn<() => Response>(() => new HttpResponse(null, { status: 404 }));
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties/1/settlements`, () =>
      HttpResponse.json({ items: [], nextCursor: null }),
    ),
    http.get(`${apiBaseUrl}/api/afterparties/1/settlements/:settlementId`, detail),
  );
  pullToRefresh(screen.getByText('50,000원'));
  expect(await screen.findByText('보낼 정산이 없어요.')).toBeVisible();
  expect(detail).not.toHaveBeenCalled();
});

it('완료 시각을 한국 날짜로 표시하고 시각이 없으면 날짜를 생략한다', async () => {
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties/1/settlements/:settlementId`, ({ params }) => {
      const first = params.settlementId === '1';

      return HttpResponse.json({
        ...fakeSettlementDetailResponse({ includeOptional: false }),
        settlementId: Number(params.settlementId),
        creatorName: first ? '이야뿌' : '최야뿌',
        myAmount: 10000,
        bank: 'TOSS',
        accountNumber: '123',
        accountHolder: '이야뿌',
        photos: [],
        isMe: false,
        paymentStatus: 'PAID',
        statusChangedAt: first ? '2026-03-20T15:30:00Z' : null,
      });
    }),
  );
  mount();
  expect(await screen.findByText('03.21에 송금했어요')).toBeVisible();
  expect(
    within(screen.getByRole('region', { name: '최야뿌님 정산' })).getByText('송금했어요'),
  ).toBeVisible();
});

it('최초 조회 동안 로딩을 안내하고 헤더를 유지한 뒤 정산 본문으로 전환한다', async () => {
  let finishLoading: () => void = vi.fn<() => void>();
  const responseReady = new Promise<void>((resolve) => {
    finishLoading = resolve;
  });
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties/1/settlements`, async () => {
      await responseReady;

      return undefined;
    }),
  );
  const { events } = mount();

  try {
    expect(events).toEqual([]);
    expect(screen.getByRole('status')).toHaveTextContent('정산을 불러오고 있어요.');
    expect(screen.getByRole('heading', { name: '뒤풀이 정산' })).toBeVisible();
    expect(screen.getByRole('button', { name: '뒤로가기' })).toBeVisible();
    expect(screen.queryByRole('region', { name: '송금 요약' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '송금했어요' })).not.toBeInTheDocument();
  } finally {
    finishLoading();
  }
  expect(await screen.findByRole('region', { name: '송금 요약' })).toBeVisible();
  expect(screen.queryByText('정산을 불러오고 있어요.')).not.toBeInTheDocument();
  expect(screen.getByText('50,000원')).toBeVisible();
  expect(events).toEqual([
    { name: 'settlement_list_viewed', properties: { pending_count: 2, pending_amount: 50000 } },
  ]);
});

it('복사 원문·완료 후 잔액 재조회·되돌리기 취소와 확정을 연결한다', async () => {
  const { user, events } = mount();
  const copy = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
  const first = within(await screen.findByRole('region', { name: '이야뿌님 정산' }));
  first.getByRole('button', { name: '증빙 사진 1장 보기' }).focus();
  await user.keyboard('{Enter}');
  const proof = within(await screen.findByRole('dialog', { name: '이미지 전체보기' }));
  expect(proof.getByText('이미지를 표시하지 못했어요.')).toBeVisible();
  await user.click(proof.getByRole('button', { name: '전체보기 뒤로가기' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  await user.click(first.getByRole('button', { name: '복사' }));
  expect(copy).toHaveBeenCalledWith('1000-1234-5678');
  expect(await screen.findByText('계좌번호를 복사했어요')).toBeVisible();
  await user.click(first.getByRole('button', { name: '송금했어요' }));
  await waitFor(() =>
    expect(
      within(screen.getByRole('region', { name: '송금 요약' })).getByText('16,000원'),
    ).toBeVisible(),
  );
  expect(screen.getByText('1 / 2 완료')).toBeVisible();
  await user.click(first.getByRole('button', { name: '되돌리기' }));
  let dialog = within(await screen.findByRole('alertdialog', { name: '송금 완료를 되돌릴까요?' }));
  await user.keyboard('{Tab}');
  expect(dialog.getByRole('button', { name: '취소' })).toHaveFocus();
  await user.keyboard('{Enter}');
  expect(events.map(({ name }) => name)).toEqual([
    'settlement_list_viewed',
    'settlement_account_copied',
    'settlement_marked_paid',
  ]);
  expect(screen.getByText('1 / 2 완료')).toBeVisible();
  await user.click(first.getByRole('button', { name: '되돌리기' }));
  dialog = within(await screen.findByRole('alertdialog', { name: '송금 완료를 되돌릴까요?' }));
  await user.click(dialog.getByRole('button', { name: '되돌리기' }));
  expect(await screen.findByText('50,000원')).toBeVisible();
  expect(screen.getByText('0 / 2 완료')).toBeVisible();
  expect(events.slice(1)).toEqual([
    { name: 'settlement_account_copied', properties: { settlement_id: '1' } },
    { name: 'settlement_marked_paid', properties: { settlement_id: '1' } },
    { name: 'settlement_paid_reverted', properties: { settlement_id: '1' } },
  ]);
});

it('복사 실패와 서버 변경 실패를 성공으로 표시하지 않는다', async () => {
  const { user, events } = mount();
  vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'));
  server.use(
    http.put(
      `${apiBaseUrl}/api/afterparties/1/settlements/1/payment`,
      () => new HttpResponse(null, { status: 500 }),
    ),
  );
  const first = within(await screen.findByRole('region', { name: '이야뿌님 정산' }));
  await user.click(first.getByRole('button', { name: '복사' }));
  expect(
    await screen.findByText('복사하지 못했어요. 계좌번호를 직접 선택해 복사해 주세요.'),
  ).toBeVisible();
  await user.click(first.getByRole('button', { name: '송금했어요' }));
  expect(await first.findByRole('alert')).toHaveTextContent('변경 여부를 확인하지 못했어요');
  expect(screen.getByText('50,000원')).toBeVisible();
  expect(first.getByText('미송금')).toBeVisible();
  expect(events.map(({ name }) => name)).toEqual([
    'settlement_list_viewed',
    'settlement_account_copied',
  ]);
});

it('송금 응답이 잘못되면 기존 상태를 유지하고 자동 재전송하지 않는다', async () => {
  let detailRequests = 0;
  let paymentRequests = 0;
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties/1/settlements/1`, () => {
      detailRequests += 1;

      return undefined;
    }),
    http.put(`${apiBaseUrl}/api/afterparties/1/settlements/1/payment`, () => {
      paymentRequests += 1;

      return HttpResponse.json({ paymentStatus: 'INVALID' });
    }),
  );
  const { user, events } = mount();
  const first = within(await screen.findByRole('region', { name: '이야뿌님 정산' }));
  const initialDetailRequests = detailRequests;
  await user.click(first.getByRole('button', { name: '송금했어요' }));
  expect(await first.findByRole('alert')).toHaveTextContent('변경 여부를 확인하지 못했어요');
  expect(detailRequests).toBe(initialDetailRequests);
  expect(first.getByText('미송금')).toBeVisible();
  expect(paymentRequests).toBe(1);
  expect(events.map(({ name }) => name)).toEqual(['settlement_list_viewed']);
});

it.each([false, true])(
  'PAID 요청이 성공할 때 카드가 남아 있어야 기록한다 (화면 이탈 %s)',
  async (leave) => {
    let finishPayment: () => void = vi.fn<() => void>();
    const responseReady = new Promise<void>((resolve) => {
      finishPayment = resolve;
    });
    server.use(
      http.put(`${apiBaseUrl}/api/afterparties/1/settlements/2/payment`, async () => {
        await responseReady;

        return HttpResponse.json({});
      }),
    );
    const { user, client, events, unmount } = mount();
    const card = within(await screen.findByRole('region', { name: '최야뿌님 정산' }));
    await user.click(card.getByRole('button', { name: '송금했어요' }));

    try {
      expect(client.isMutating()).toBe(1);
      expect(events).toHaveLength(1);

      if (leave) {
        unmount();
      }
    } finally {
      finishPayment();
    }
    await waitFor(() => expect(client.isMutating()).toBe(0));
    expect(events.slice(1)).toEqual(
      leave ? [] : [{ name: 'settlement_marked_paid', properties: { settlement_id: '2' } }],
    );
  },
);

it('분석 전송이 실패해도 복사와 송금, 되돌리기를 완료한다', async () => {
  const { user, client } = mount();
  configureAnalyticsCapture(client, () => {
    throw new Error('분석 전송 실패');
  });
  copyClipboard.mockResolvedValueOnce();
  const card = within(await screen.findByRole('region', { name: '이야뿌님 정산' }));
  await user.click(card.getByRole('button', { name: '복사' }));
  expect(await screen.findByText('계좌번호를 복사했어요')).toBeVisible();
  await user.click(card.getByRole('button', { name: '송금했어요' }));
  await user.click(await card.findByRole('button', { name: '되돌리기' }));
  const dialog = within(await screen.findByRole('alertdialog'));
  await user.click(dialog.getByRole('button', { name: '되돌리기' }));
  expect(await card.findByText('미송금')).toBeVisible();
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
});

it('되돌리기 실패 시 확인창과 완료 상태를 유지하고 재시도 성공 후 닫는다', async () => {
  const { user, events } = mount();
  const first = within(await screen.findByRole('region', { name: '이야뿌님 정산' }));
  await user.click(first.getByRole('button', { name: '송금했어요' }));
  await user.click(await first.findByRole('button', { name: '되돌리기' }));
  server.use(
    http.put(
      `${apiBaseUrl}/api/afterparties/1/settlements/1/payment`,
      () => new HttpResponse(null, { status: 500 }),
      { once: true },
    ),
  );
  const dialogElement = await screen.findByRole('alertdialog', { name: '송금 완료를 되돌릴까요?' });
  const dialog = within(dialogElement);
  await user.click(document.body);
  expect(dialogElement).toBeVisible();
  await user.click(dialog.getByRole('button', { name: '되돌리기' }));
  expect(await dialog.findByRole('alert')).toHaveTextContent(
    '변경 여부를 확인하지 못했어요. 다시 들어와 상태를 확인해 주세요.',
  );
  expect(dialogElement).toBeVisible();
  expect(events.filter(({ name }) => name === 'settlement_paid_reverted')).toHaveLength(1);
  expect(screen.getByText('1 / 2 완료')).toBeVisible();
  await user.click(dialog.getByRole('button', { name: '되돌리기' }));
  await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
  expect(screen.getByText('0 / 2 완료')).toBeVisible();
  expect(events.filter(({ name }) => name === 'settlement_paid_reverted')).toHaveLength(2);
});

it('다음 페이지가 남아 있으면 부분 합계임을 표시하고 더 보기로 조회한다', async () => {
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties/1/settlements`, ({ request }) =>
      HttpResponse.json({
        items: [],
        nextCursor: new URL(request.url).searchParams.has('cursor') ? null : 'next',
      }),
    ),
  );
  const { user, events, setActive } = mount();
  expect(await screen.findByText('불러온 정산의 남은 금액')).toBeVisible();
  await user.click(screen.getByRole('button', { name: '정산 더 보기' }));
  expect(await screen.findByText('보낼 정산이 없어요.')).toBeVisible();
  expect(screen.queryByText('불러온 정산의 남은 금액')).not.toBeInTheDocument();
  expect(events).toEqual([{ name: 'settlement_list_viewed', properties: {} }]);
  setActive(false);
  setActive(true);
  expect(events).toHaveLength(2);
  expect(events[1]).toEqual({
    name: 'settlement_list_viewed',
    properties: { pending_count: 0, pending_amount: 0 },
  });
});

it('잘못된 회식 ID는 조회하지 않고 복귀할 수 있는 안내를 표시한다', () => {
  mount('invalid');
  expect(screen.getByText('뒤풀이를 찾을 수 없어요.')).toBeVisible();
  expect(screen.getByRole('button', { name: '뒤로가기' })).toBeVisible();
});

it('공용 복사 함수가 완료된 뒤 성공을 알리고 대기 중에는 중복 실행을 막는다', async () => {
  let finishCopy: () => void = vi.fn<() => void>();
  copyClipboard.mockImplementationOnce(
    () =>
      new Promise<void>((resolve) => {
        finishCopy = resolve;
      }),
  );
  const { user, events } = mount();
  const browserCopy = vi.spyOn(navigator.clipboard, 'writeText');
  const first = within(await screen.findByRole('region', { name: '이야뿌님 정산' }));
  await user.click(first.getByRole('button', { name: '복사' }));
  expect(copyClipboard).toHaveBeenCalledWith('1000-1234-5678');
  expect(first.getByRole('button', { name: /복사/ })).toBeDisabled();
  expect(screen.queryByText('계좌번호를 복사했어요')).not.toBeInTheDocument();
  expect(events.at(-1)?.name).toBe('settlement_account_copied');
  finishCopy();
  expect(await screen.findByText('계좌번호를 복사했어요')).toBeVisible();
  expect(browserCopy).not.toHaveBeenCalled();
});

it('미지원 앱에서는 업데이트 안내를 표시하고 복사에 성공한 것으로 처리하지 않는다', async () => {
  copyClipboard.mockRejectedValueOnce(new Error('복사하려면 앱을 업데이트해 주세요.'));
  const { user, events } = mount();
  const browserCopy = vi.spyOn(navigator.clipboard, 'writeText');
  const first = within(await screen.findByRole('region', { name: '이야뿌님 정산' }));
  await user.click(first.getByRole('button', { name: '복사' }));
  expect(await screen.findByText('복사하려면 앱을 업데이트해 주세요.')).toBeVisible();
  expect(events.at(-1)?.name).toBe('settlement_account_copied');
  expect(screen.queryByText('계좌번호를 복사했어요')).not.toBeInTheDocument();
  expect(browserCopy).not.toHaveBeenCalled();
});

it.each(['', '/1'])(
  '보낼 돈 %s 갱신 실패는 기존 요약·카드를 유지하고 안내를 추가하지 않는다',
  async (suffix) => {
    const { events, refetch } = mount();
    await screen.findByRole('region', { name: '이야뿌님 정산' });
    server.use(
      http.get(
        `${apiBaseUrl}/api/afterparties/1/settlements${suffix}`,
        () => new HttpResponse(null, { status: 500 }),
      ),
    );
    await refetch();
    expect(screen.getByRole('region', { name: '이야뿌님 정산' })).toBeVisible();
    expect(screen.getByText('50,000원')).toBeVisible();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByText(/최신 상태를 불러오지 못했어요/)).not.toBeInTheDocument();
    server.resetHandlers();
    await refetch();
    expect(events).toHaveLength(1);
  },
);

it('송금 후 갱신 오류 중 전면에 복귀하면 복구된 미송금 집계를 한 번 기록한다', async () => {
  const { user, events, refetch } = mount();
  const card = within(await screen.findByRole('region', { name: '이야뿌님 정산' }));
  await user.click(card.getByRole('button', { name: '송금했어요' }));
  await within(screen.getByRole('region', { name: '송금 요약' })).findByText('16,000원');
  server.use(
    http.get(
      `${apiBaseUrl}/api/afterparties/1/settlements`,
      () => new HttpResponse(null, { status: 500 }),
    ),
  );
  await refetch();
  const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
  document.dispatchEvent(new Event('visibilitychange'));
  visibility.mockRestore();
  document.dispatchEvent(new Event('visibilitychange'));
  expect(events.map(({ name }) => name)).toEqual([
    'settlement_list_viewed',
    'settlement_marked_paid',
  ]);
  server.resetHandlers();
  await refetch();
  expect(events.slice(2)).toEqual([
    { name: 'settlement_list_viewed', properties: { pending_count: 1, pending_amount: 16000 } },
  ]);
});
