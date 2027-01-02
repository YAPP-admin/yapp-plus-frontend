/** 서버 요약·상태별 커서 명단·오류·직접 진입 입력을 사용자 흐름으로 검증합니다. */
import { useState, type ReactNode } from 'react';
import { ApiError } from '@yapp-plus/api';
import { fakeSettlementDetailResponse } from '@yapp-plus/api/generated/faker';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { expect, it, vi } from 'vitest';
import { pullToRefresh } from '@/shared/testing/pull-to-refresh';
import { apiBaseUrl, server } from '@/mocks/server';
import { configureAnalyticsCapture, type AnalyticsEvent } from '@/shared/lib/analytics/capture';
import { SettlementStatusPage } from './settlement-status-page';

vi.mock('@/app/navigation/activity-link', () => ({
  ActivityLink: ({ children }: { children: ReactNode }) => <a href="/edit">{children}</a>,
}));
vi.mock('../model/use-settlement-status-photo-viewer', () => ({
  useSettlementStatusPhotoViewer: () => {
    const [imageId, setImageId] = useState<string | null>(null);

    return { imageId, onSelect: setImageId, onClose: () => setImageId(null) };
  },
}));
vi.mock('@/features/auth', () => ({
  isAuthenticationError: (error: unknown) => error instanceof ApiError && error.status === 401,
  useNativeAuthSession: () => ({ phase: 'SIGNED_IN', apiOptions: {} }),
}));
vi.mock('@/app/navigation/back-button', () => ({
  BackButton: () => <button type="button">뒤로가기</button>,
}));

function mount(
  diningId = '4',
  settlementId = '5',
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } }),
) {
  const events: AnalyticsEvent[] = [];
  configureAnalyticsCapture(client, (event) => events.push(event));
  render(
    <QueryClientProvider client={client}>
      <SettlementStatusPage diningId={diningId} settlementId={settlementId} />
    </QueryClientProvider>,
  );

  return { user: userEvent.setup(), events, client };
}

it('서버 전체 요약과 미송금·완료 명단을 표시하고 키보드로 탭을 전환한다', async () => {
  const { user, events } = mount();
  expect(events).toEqual([]);
  expect(screen.getByRole('status')).toHaveTextContent('정산 현황을 불러오고 있어요.');
  const summary = within(await screen.findByRole('region', { name: '수금 요약' }));
  expect(summary.getByText('120,000원 남았어요')).toBeVisible();
  expect(summary.getByText('310,000원')).toBeVisible();
  expect(screen.getByRole('region', { name: '수금 요약' })).toHaveTextContent('19 / 31명');
  expect(summary.getByRole('progressbar')).toHaveValue(19);
  expect(await screen.findByText('회원 12')).toBeVisible();
  expect(screen.getByText('정산 중')).toBeVisible();
  expect(screen.queryByText('정산 완료')).not.toBeInTheDocument();
  expect(screen.getByText(/송금 요청 알림을 자동으로 보내요/)).toBeVisible();
  const unpaid = screen.getByRole('tab', { name: '미송금 12' });
  unpaid.focus();
  await user.keyboard('{ArrowRight}');
  expect(screen.getByRole('tab', { name: '송금 완료 19' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  expect(await screen.findByText('회원 19')).toBeVisible();
  expect(screen.queryByText(/송금 요청 알림을 자동으로 보내요/)).not.toBeInTheDocument();
  expect(events).toEqual([
    { name: 'settlement_status_viewed', properties: { settlement_id: '5', paid_ratio: 19 / 31 } },
  ]);
});

it('현황을 당기면 선택한 납부 명단만 다시 조회한다', async () => {
  const { user, client } = mount();
  await screen.findByText('회원 12');
  await user.click(screen.getByRole('tab', { name: '송금 완료 19' }));
  await screen.findByText('회원 19');
  const filters: (string | null)[] = [];
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties/4/settlements/5/recipients`, ({ request }) => {
      filters.push(new URL(request.url).searchParams.get('paymentStatus'));

      return HttpResponse.json({ settlementId: 5, items: [], nextCursor: null });
    }),
  );
  pullToRefresh(screen.getByRole('heading', { name: '정산 현황' }));
  expect(client.isFetching()).toBe(0);
  expect(filters).toEqual([]);
  pullToRefresh(screen.getByText('120,000원 남았어요'));
  expect(await screen.findByText('송금 완료한 사람이 없어요.')).toBeVisible();
  expect(filters).toEqual(['PAID']);
});

it.each([
  '/api/afterparties/4',
  '/api/afterparties/4/settlements/5',
  '/api/afterparties/4/settlements/5/summary',
  '/api/afterparties/4/settlements/5/recipients',
])('%s 재조회 실패는 숨기고 마지막 성공 현황과 선택 탭을 유지한다', async (path) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const { user, events } = mount('4', '5', client);
  await screen.findByText('120,000원 남았어요');
  await user.click(screen.getByRole('tab', { name: '송금 완료 19' }));
  server.use(http.get(`${apiBaseUrl}${path}`, () => new HttpResponse(null, { status: 500 })));
  await act(() => client.invalidateQueries());
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.getByText('120,000원 남았어요')).toBeVisible();
  expect(screen.getByRole('button', { name: '증빙 사진 1 크게 보기' })).toBeVisible();
  expect(screen.getByRole('tab', { name: '송금 완료 19' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await user.click(screen.getByRole('tab', { name: '미송금 12' }));
  server.resetHandlers();
  await act(() => client.invalidateQueries());
  await user.click(screen.getByRole('tab', { name: '송금 완료 19' }));
  expect(events).toHaveLength(1);
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.getByText('120,000원 남았어요')).toBeVisible();
});

it('재조회에서 인증 오류 401이 발생하면 기존 현황을 숨긴다', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  mount('4', '5', client);
  await screen.findByText('120,000원 남았어요');
  server.use(
    http.get(
      `${apiBaseUrl}/api/afterparties/4/settlements/5/summary`,
      () => new HttpResponse(null, { status: 401 }),
    ),
  );
  await client.invalidateQueries();
  expect(await screen.findByRole('alert')).toHaveTextContent('정산 현황을 불러오지 못했어요.');
  expect(screen.queryByText('120,000원 남았어요')).not.toBeInTheDocument();
});

it.each(['summary', 'recipients'])(
  '%s 재조회가 403이어도 마지막 성공 데이터를 유지한다',
  async (endpoint) => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    mount('4', '5', client);
    await screen.findByText('회원 12');
    server.use(
      http.get(
        `${apiBaseUrl}/api/afterparties/4/settlements/5/${endpoint}`,
        () => new HttpResponse(null, { status: 403 }),
      ),
    );
    await act(() => client.invalidateQueries());
    expect(screen.getByText('120,000원 남았어요')).toBeVisible();
    expect(screen.getByText('회원 12')).toBeVisible();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  },
);

it('전원 완료 시 잔액 0과 완료 안내를 표시한다', async () => {
  mount('3', '6');
  expect(await screen.findByText('송금을 완료했어요!')).toBeVisible();
  expect(screen.getByText('80,000원')).toBeVisible();
  expect(await screen.findByText('정산을 모두 받았어요')).toBeVisible();
  expect(screen.getByText('정산 완료')).toBeVisible();
  expect(screen.queryByText('정산 중')).not.toBeInTheDocument();
});

it('더 보기 요청에 상태와 커서를 유지하며 집계를 부분 명단으로 바꾸지 않는다', async () => {
  const requests: string[] = [];
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties/4/settlements/5/recipients`, ({ request }) => {
      const query = new URL(request.url).searchParams;
      requests.push(query.toString());

      return HttpResponse.json({
        afterpartyId: 4,
        settlementId: 5,
        items: [],
        nextCursor: query.has('cursor') ? null : 'next',
      });
    }),
  );
  const { user, events } = mount();
  await user.click(await screen.findByRole('button', { name: '명단 더 보기' }));
  expect(events).toHaveLength(1);
  expect(requests).toEqual(['paymentStatus=UNPAID', 'paymentStatus=UNPAID&cursor=next']);
  expect(screen.getByText('120,000원 남았어요')).toBeVisible();
});

it('명단 오류는 요약을 유지하고 다시 시도할 수 있다', async () => {
  server.use(
    http.get(
      `${apiBaseUrl}/api/afterparties/4/settlements/5/recipients`,
      () => new HttpResponse(null, { status: 500 }),
    ),
  );
  const { user, events } = mount();
  expect(await screen.findByRole('heading', { name: '명단을 불러오지 못했어요.' })).toBeVisible();
  expect(events).toHaveLength(1);
  expect(screen.getByText('120,000원 남았어요')).toBeVisible();
  server.resetHandlers();
  await user.click(screen.getByRole('button', { name: '명단 다시 시도' }));
  expect(await screen.findByText('회원 12')).toBeVisible();
});

it('송금 완료 명단의 최초 403은 선택한 탭과 수금 요약을 유지한다', async () => {
  const { user } = mount();
  await screen.findByText('회원 12');
  server.use(
    http.get(
      `${apiBaseUrl}/api/afterparties/4/settlements/5/recipients`,
      () => new HttpResponse(null, { status: 403 }),
    ),
  );
  const paidTab = screen.getByRole('tab', { name: '송금 완료 19' });
  await user.click(paidTab);

  expect(await screen.findByRole('heading', { name: '명단을 불러오지 못했어요.' })).toBeVisible();
  expect(screen.getByText('정산자만 확인할 수 있어요.')).toBeVisible();
  expect(paidTab).toHaveAttribute('aria-selected', 'true');
  expect(screen.getByText('120,000원 남았어요')).toBeVisible();

  server.resetHandlers();
  await user.click(screen.getByRole('button', { name: '명단 다시 시도' }));
  expect(await screen.findByText('회원 19')).toBeVisible();
  expect(paidTab).toHaveAttribute('aria-selected', 'true');
});

it('정산자 권한 오류는 완료 화면으로 표시하지 않는다', async () => {
  server.use(
    http.get(
      `${apiBaseUrl}/api/afterparties/4/settlements/5/summary`,
      () => new HttpResponse(null, { status: 403 }),
    ),
  );
  mount();
  expect(await screen.findByRole('alert')).toHaveTextContent('정산자만 확인할 수 있어요.');
  expect(screen.queryByText('정산 완료')).not.toBeInTheDocument();
});

it('잘못된 URL 식별자는 조회하지 않는다', () => {
  mount('1', 'invalid');
  expect(screen.getByText('정산을 찾을 수 없어요.')).toBeVisible();
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
});

it('포지션별 캐릭터를 표시하고 포지션이 없으면 기본 프로필을 표시한다', async () => {
  mount();
  await screen.findByText('회원 12');
  const expected = [
    'pm',
    'design',
    'web',
    'mobile',
    'mobile',
    'mobile',
    'server',
    'ai-native',
    null,
  ];
  const rows = screen.getAllByRole('listitem');
  expected.forEach((avatar, index) => {
    const name = `회원 ${index + 1}`;
    const row = rows.find((item) => within(item).queryByText(name));

    if (!row) {
      throw new Error(`${name}의 정산 항목을 찾을 수 없습니다.`);
    }
    expect(within(row).getByAltText('')).toHaveAttribute(
      'src',
      avatar ? `/images/my/profile-${avatar}.svg` : '/images/my/user-profile.svg',
    );
  });
});

it('회식 종료 여부와 무관하게 서버 정산 집계로 배지를 표시한다', async () => {
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties/4`, () =>
      HttpResponse.json({
        afterpartyId: 4,
        title: '모집 중인 회식',
        content: '안내',
        startsAt: '2026-03-21T09:30:00Z',
        state: 'OPEN',
        hyperlink: null,
        settlementOpen: false,
        attendingCount: 7,
      }),
    ),
  );
  mount();
  await screen.findByText('모집 중인 회식');
  expect(screen.getByText('정산 중')).toBeVisible();
  expect(screen.queryByText('종료')).not.toBeInTheDocument();
});

it('사진이 없으면 증빙 행을 숨기고 수정 링크는 헤더에서만 제공한다', async () => {
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties/4/settlements/5`, () =>
      HttpResponse.json({
        ...fakeSettlementDetailResponse({ includeOptional: false }),
        isMe: true,
        myAmount: 0,
        photos: [],
      }),
    ),
  );
  mount();
  await screen.findByRole('link', { name: '수정' });
  expect(within(screen.getByRole('banner')).getByRole('link', { name: '수정' })).toBeVisible();
  expect(screen.getByRole('region', { name: '회식 정보' })).not.toHaveTextContent('증빙');
  expect(screen.queryByText('수정하기')).not.toBeInTheDocument();
  expect(screen.getByRole('region', { name: '납부 명단' })).toHaveTextContent('미송금 12명');
});

it('증빙 상세 조회 실패를 빈 사진으로 처리하지 않고 재시도로 복구한다', async () => {
  server.use(
    http.get(
      `${apiBaseUrl}/api/afterparties/4/settlements/5`,
      () => new HttpResponse(null, { status: 500 }),
    ),
  );
  const { user, events } = mount();
  expect(await screen.findByRole('alert')).toHaveTextContent('정산 현황을 불러오지 못했어요.');
  expect(events).toEqual([]);
  expect(screen.queryByRole('link', { name: '수정' })).not.toBeInTheDocument();
  server.resetHandlers();
  await user.click(screen.getByRole('button', { name: '다시 시도' }));
  expect(await screen.findByRole('button', { name: '증빙 사진 1 크게 보기' })).toBeVisible();
  expect(events).toHaveLength(1);
});
