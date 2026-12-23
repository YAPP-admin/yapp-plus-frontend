/** 단일 후보 조회와 검색 중 선택 유지·본인 고정·오류 복구를 사용자 동작으로 검증합니다. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { fakeSettlementCandidateResponse } from '@yapp-plus/api/generated/faker';
import { apiBaseUrl, server } from '@/mocks/server';
import { SettlementCreatePage } from './settlement-create-page';

vi.mock('@/app/navigation/back-button', () => ({
  BackButton: () => <button type="button">뒤로가기</button>,
}));
afterEach(() => vi.unstubAllEnvs());
function mount() {
  vi.stubEnv('VITE_API_MOCKING', 'true');
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <SettlementCreatePage
        diningId="3"
        step="roster"
        onAmountStep={vi.fn<() => void>()}
        onRosterStep={vi.fn<() => void>()}
      />
    </QueryClientProvider>,
  );
}
it('cursor 없이 한 번 받은 후보 안에서 검색·선택·필터를 처리하고 본인은 고정한다', async () => {
  const requests: string[] = [];
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties/3/settlement-participants`, ({ request }) => {
      requests.push(new URL(request.url).search);

      return HttpResponse.json({
        afterpartyId: 3,
        settlementId: null,
        nextCursor: 'ignored-cursor',
        items: ['김야뿌', '박야뿌'].map((name, index) => ({
          ...fakeSettlementCandidateResponse(),
          recipientId: index === 0 ? null : 900,
          userId: index + 2,
          generationIds: index === 0 ? [501, 12] : [12],
          name,
          isMe: false,
        })),
      });
    }),
  );
  mount();
  const self = await screen.findByRole('checkbox', { name: '테스트 회원 (나, 필수 포함)' });
  expect(self).toBeChecked();
  expect(self).toBeDisabled();
  expect(screen.getByRole('button', { name: '선택 1' })).toBeVisible();
  const user = userEvent.setup();
  await user.click(screen.getByRole('checkbox', { name: '김야뿌' }));
  await user.click(screen.getByRole('combobox', { name: '기수' }));
  await user.click(await screen.findByRole('option', { name: '27기' }));
  expect(screen.getByRole('checkbox', { name: '김야뿌' })).toBeChecked();
  expect(screen.queryByRole('checkbox', { name: '박야뿌' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('combobox', { name: '기수' }));
  await user.click(await screen.findByRole('option', { name: '29기' }));
  expect(screen.getByRole('button', { name: '김야뿌 선택 해제' })).toBeVisible();
  await user.click(screen.getByRole('button', { name: '김야뿌 선택 해제' }));
  expect(screen.getByRole('checkbox', { name: '김야뿌' })).not.toBeChecked();
  await user.click(screen.getByRole('checkbox', { name: '김야뿌' }));
  await user.type(screen.getByRole('searchbox'), '박');
  expect(screen.queryByRole('checkbox', { name: '김야뿌' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('checkbox', { name: '박야뿌' }));
  await user.clear(screen.getByRole('searchbox'));
  expect(screen.getByRole('button', { name: '선택 3' })).toBeVisible();
  expect(screen.getByRole('checkbox', { name: '김야뿌' })).toBeChecked();
  await user.click(screen.getByRole('checkbox', { name: '김야뿌' }));
  await user.click(screen.getByRole('button', { name: '미선택 1' }));
  expect(screen.getByRole('checkbox', { name: '김야뿌' })).not.toBeChecked();
  expect(screen.queryByRole('checkbox', { name: '박야뿌' })).not.toBeInTheDocument();
  await user.type(screen.getByRole('searchbox'), '없는이름');
  expect(screen.getByRole('status')).toHaveTextContent('조건에 맞는 회원이 없어요.');
  expect(requests).toEqual(['']);
});
it('후보 조회 실패는 오류 경계의 재시도로 복구한다', async () => {
  const user = userEvent.setup();
  const path = `${apiBaseUrl}/api/afterparties/3/settlement-participants`;
  server.use(http.get(path, () => new HttpResponse(null, { status: 503 })));
  mount();
  const retry = await screen.findByRole('button', { name: '다시 시도' });
  expect(screen.getByRole('heading', { name: '정산 후보를 불러오지 못했어요.' })).toBeVisible();
  expect(screen.getByRole('heading', { name: '정산할 사람' })).toBeVisible();
  expect(screen.getByRole('button', { name: '뒤로가기' })).toBeEnabled();

  // 반복 실패 후에도 같은 화면에서 키보드로 다시 복구할 수 있습니다.
  retry.focus();
  await user.keyboard('{Enter}');
  await screen.findByRole('heading', { name: '정산 후보를 불러오지 못했어요.' });
  server.use(
    http.get(path, () =>
      HttpResponse.json({ afterpartyId: 3, settlementId: null, items: [], nextCursor: null }),
    ),
  );
  await user.click(screen.getByRole('button', { name: '다시 시도' }));
  expect(
    await screen.findByRole('checkbox', { name: '테스트 회원 (나, 필수 포함)' }),
  ).toBeChecked();
  expect(screen.getByRole('button', { name: '전체 1' })).toBeVisible();
});

it('등록된 기수가 없으면 선택기를 비활성화하고 후보를 표시하지 않는다', async () => {
  server.use(
    http.get(`${apiBaseUrl}/api/generations`, () => HttpResponse.json({ generations: [] })),
  );
  mount();
  expect(await screen.findByRole('combobox', { name: '기수' })).toBeDisabled();
  expect(screen.getByRole('combobox', { name: '기수' })).toHaveTextContent('등록된 기수가 없어요');
  expect(screen.queryByRole('checkbox', { name: '서야뿌' })).not.toBeInTheDocument();
});

it('기수 칩을 키보드로 열고 닫을 수 있다', async () => {
  const user = userEvent.setup();
  mount();
  const trigger = await screen.findByRole('combobox', { name: '기수' });
  trigger.focus();
  await user.keyboard('{Enter}');
  expect(await screen.findByRole('option', { name: '27기' })).toBeVisible();
  expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await user.keyboard('{Escape}');
  expect(trigger).toHaveAttribute('aria-expanded', 'false');
});

it('투표 진행 중 후보 조회를 거절하면 마감 안내를 표시한다', async () => {
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties/3/settlement-participants`, () =>
      HttpResponse.json({ code: 'SETTLEMENT_VOTING_OPEN', message: '마감 전' }, { status: 409 }),
    ),
  );
  mount();
  expect(await screen.findByText('투표가 마감된 후 정산할 수 있어요.')).toBeVisible();
});
