/** 서버 요약·상태별 커서 명단·오류·직접 진입 입력을 사용자 흐름으로 검증합니다. */
import type { ReactNode } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { expect, it, vi } from 'vitest';
import { apiBaseUrl, server } from '@/mocks/server';
import { SettlementStatusPage } from './settlement-status-page';

vi.mock('@/app/navigation/activity-link', () => ({
  ActivityLink: ({ children }: { children: ReactNode }) => <a href="/edit">{children}</a>,
}));
vi.mock('@/features/auth', () => ({
  useNativeAuthSession: () => ({ phase: 'SIGNED_IN', apiOptions: {} }),
}));
vi.mock('@/app/navigation/back-button', () => ({ BackButton: () => <button>뒤로가기</button> }));

function mount(diningId = '4', settlementId = '5') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <SettlementStatusPage diningId={diningId} settlementId={settlementId} />
    </QueryClientProvider>,
  );
  return userEvent.setup();
}

it('서버 전체 요약과 미송금·완료 명단을 표시하고 키보드로 탭을 전환한다', async () => {
  const user = mount();
  expect(screen.getByRole('status')).toHaveTextContent('정산 현황을 불러오고 있어요.');
  const summary = within(await screen.findByRole('region', { name: '수금 요약' }));
  expect(summary.getByText('120,000원 남았어요')).toBeVisible();
  expect(summary.getByText('310,000원')).toBeVisible();
  expect(screen.getByRole('region', { name: '수금 요약' })).toHaveTextContent('19 / 31명');
  expect(summary.getByRole('progressbar')).toHaveAttribute('value', '19');
  expect(await screen.findByText('회원 12')).toBeVisible();
  expect(screen.getByText('정산 중')).toBeVisible();
  expect(screen.queryByText('정산 완료')).toBeNull();
  expect(screen.getByText(/송금 요청 알림을 자동으로 보내요/)).toBeVisible();
  const unpaid = screen.getByRole('radio', { name: '미송금 12' });
  unpaid.focus();
  await user.keyboard('{ArrowRight}');
  expect(screen.getByRole('radio', { name: '송금 완료 19' })).toBeChecked();
  expect(await screen.findByText('회원 19')).toBeVisible();
  expect(screen.queryByText(/송금 요청 알림을 자동으로 보내요/)).toBeNull();
});

it('전원 완료 시 잔액 0과 완료 안내를 표시한다', async () => {
  mount('3', '6');
  expect(await screen.findByText('송금을 완료했어요!')).toBeVisible();
  expect(screen.getByText('80,000원')).toBeVisible();
  expect(await screen.findByText('정산을 모두 받았어요')).toBeVisible();
  expect(screen.getByText('정산 완료')).toBeVisible();
  expect(screen.queryByText('정산 중')).toBeNull();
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
  const user = mount();
  await user.click(await screen.findByRole('button', { name: '명단 더 보기' }));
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
  const user = mount();
  expect(await screen.findByText('명단을 불러오지 못했어요.')).toBeVisible();
  expect(screen.getByText('120,000원 남았어요')).toBeVisible();
  server.resetHandlers();
  await user.click(screen.getByRole('button', { name: '명단 다시 시도' }));
  expect(await screen.findByText('회원 12')).toBeVisible();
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
  expect(screen.queryByText('정산 완료')).toBeNull();
});

it('잘못된 URL 식별자는 조회하지 않는다', () => {
  mount('1', 'invalid');
  expect(screen.getByText('정산을 찾을 수 없어요.')).toBeVisible();
  expect(screen.queryByRole('status')).toBeNull();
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
  expected.forEach((avatar, index) => {
    const row = screen.getByText(`회원 ${index + 1}`, { exact: true }).closest('li');
    expect(row?.querySelector('img')).toHaveAttribute(
      'src',
      avatar ? `/images/my/profile-${avatar}.svg` : '/images/my/user-profile.svg',
    );
    expect(row?.querySelector('img')).toHaveAttribute('alt', '');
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
        attendingCount: 7,
      }),
    ),
  );
  mount();
  await screen.findByText('모집 중인 회식');
  expect(screen.getByText('정산 중')).toBeVisible();
  expect(screen.queryByText('종료')).toBeNull();
});
