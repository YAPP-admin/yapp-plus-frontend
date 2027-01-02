/** 뒤풀이 참여와 정산 작성, 수정, 송금 화면 사이의 탐색을 검증합니다. */
import { renderStack, waitForTopHeading } from './stack-test-utils';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { apiBaseUrl, server } from '@/mocks/server';
import { fakeSettlementDetailResponse } from '@yapp-plus/api/generated/faker';
import type { AnalyticsEvent } from '@/shared/lib/analytics/capture';
import { http, HttpResponse } from 'msw';

function mockSettlementList() {
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties`, () =>
      HttpResponse.json({
        items: [
          {
            afterpartyId: 1,
            title: '33기 OT 뒤풀이',
            startsAt: '2026-03-21T09:30:00Z',
            settlementOpen: true,
          },
          {
            afterpartyId: 3,
            title: '32기 데모데이 회식',
            startsAt: '2025-08-30T10:00:00Z',
            settlementOpen: true,
          },
        ],
        nextCursor: null,
      }),
    ),
    http.get(`${apiBaseUrl}/api/afterparties/3/settlements`, () =>
      HttpResponse.json({
        items: [
          {
            settlementId: 6,
            creatorUserId: 1,
            isMe: true,
            myAmount: 0,
            paymentStatus: null,
            bank: null,
            accountNumber: null,
            accountHolder: null,
          },
        ],
        nextCursor: null,
      }),
    ),
  );
}

it('정산 목록의 탭·필터를 복원하고 직접 진입에서 마이페이지로 돌아간다', async () => {
  const user = userEvent.setup();
  mockSettlementList();
  window.history.replaceState({}, '', '/my/settlements?tab=receive&receiveFilter=completed');

  renderStack();
  await screen.findByRole('link', { name: '32기 데모데이 회식' }, { timeout: 10000 });
  const page = within(await waitForTopHeading('뒤풀이 정산'));
  expect(page.getByRole('tab', { name: '받을 돈' })).toHaveAttribute('aria-selected', 'true');
  expect(page.getByRole('button', { name: '정산 완료' })).toHaveAttribute('aria-pressed', 'true');
  await user.click(page.getByRole('tab', { name: /보낼 돈/ }));
  await user.click(page.getByRole('button', { name: '미송금' }));
  expect(page.getByText('남은 금액 50,000원')).toBeVisible();
  await user.click(page.getByRole('link', { name: '33기 OT 뒤풀이' }));
  await waitFor(() => expect(window.location.pathname).toBe('/my/settlements/1'));
  expect(await screen.findByRole('region', { name: '이야뿌님 정산' })).toBeVisible();
  const detail = within(await waitForTopHeading('뒤풀이 정산'));
  await user.click(detail.getByRole('button', { name: '뒤로가기' }));
  await waitFor(() => expect(window.location.pathname).toBe('/my/settlements'));
  expect(page.getByRole('button', { name: '미송금' })).toHaveAttribute('aria-pressed', 'true');
  await user.click(page.getByRole('tab', { name: '받을 돈' }));
  expect(page.getByRole('button', { name: '정산 완료' })).toHaveAttribute('aria-pressed', 'true');
  await user.click(page.getByRole('button', { name: '뒤로가기' }));
  await waitFor(() => expect(window.location.pathname).toBe('/my'));
}, 20000);

it('받을 돈 목록에서 현황을 열고 원래 필터로 돌아간다', async () => {
  const user = userEvent.setup();
  mockSettlementList();
  window.history.replaceState({}, '', '/my/settlements?tab=receive&receiveFilter=completed');
  renderStack();
  await screen.findByRole('link', { name: '32기 데모데이 회식' }, { timeout: 5000 });
  const list = within(await waitForTopHeading('뒤풀이 정산'));
  await user.click(await list.findByRole('link', { name: '32기 데모데이 회식' }));
  const status = within(await waitForTopHeading('정산 현황'));
  expect(await status.findByText('송금을 완료했어요!')).toBeVisible();
  await user.click(status.getByRole('button', { name: '뒤로가기' }));
  await waitFor(() => expect(window.location.pathname).toBe('/my/settlements'));
  expect(list.getByRole('button', { name: '정산 완료' })).toHaveAttribute('aria-pressed', 'true');
});

it('수정 직접 진입에서 저장 없이 나가면 현황 원본을 유지한다', async () => {
  const user = userEvent.setup();
  window.history.replaceState({}, '', '/my/settlements/4/7/edit');
  const capture = vi.fn<(event: AnalyticsEvent) => void>();
  renderStack({ capture });
  const edit = within(await waitForTopHeading('정산 수정'));
  const total = await edit.findByLabelText('총 금액');
  await user.clear(total);
  await user.type(total, '84000');
  await user.click(edit.getByRole('button', { name: '뒤로가기' }));
  const status = within(await waitForTopHeading('정산 현황'));
  expect(await status.findByText('60,000원 남았어요')).toBeVisible();
  expect(capture).toHaveBeenCalledWith({
    name: 'settlement_create_abandoned',
    properties: { dining_id: '4', is_edit: true, step: 'amount' },
  });
});

it('현황에서 금액과 증빙을 수정하면 같은 현황에 새 집계와 사진을 표시한다', async () => {
  const user = userEvent.setup();
  window.history.replaceState({}, '', '/my/settlements/4/7');
  renderStack();
  const status = within(await waitForTopHeading('정산 현황'));
  await user.click(await status.findByRole('link', { name: '수정' }));
  const edit = within(await waitForTopHeading('정산 수정'));
  const total = await edit.findByLabelText('총 금액');
  await user.clear(total);
  await user.type(total, '84000');
  await user.click(edit.getByRole('button', { name: '기존 증빙 사진 1 삭제' }));
  await user.click(edit.getByRole('button', { name: '수정하기' }));
  await waitForTopHeading('정산 현황');
  expect(await status.findByText('72,000원 남았어요')).toBeVisible();
  await waitFor(() =>
    expect(status.queryByRole('button', { name: '증빙 사진 1 크게 보기' })).not.toBeInTheDocument(),
  );
  await waitFor(() => expect(window.location.pathname).toBe('/my/settlements/4/7'));
});

it('현황 직접 진입은 받을 돈 목록으로 복귀한다', async () => {
  const user = userEvent.setup();
  window.history.replaceState({}, '', '/my/settlements/4/5');
  renderStack();
  const status = within(await waitForTopHeading('정산 현황'));
  expect(await status.findByText('120,000원 남았어요')).toBeVisible();
  await user.click(status.getByRole('button', { name: '뒤로가기' }));
  const list = within(await waitForTopHeading('뒤풀이 정산'));
  expect(list.getByRole('tab', { name: '받을 돈' })).toHaveAttribute('aria-selected', 'true');
});

it('회식의 본인 정산에서 동일한 현황으로 이동하고 회식으로 복귀한다', async () => {
  const user = userEvent.setup();
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties/3/settlements`, () =>
      HttpResponse.json({
        items: [
          {
            settlementId: 6,
            afterpartyId: 3,
            creatorUserId: 1,
            creatorName: '김야뿌',
            participantCount: 9,
            myAmount: 0,
            isMe: true,
            paymentStatus: null,
            bank: null,
            accountNumber: null,
            accountHolder: null,
          },
        ],
        nextCursor: null,
      }),
    ),
  );
  window.history.replaceState({}, '', '/dining/3');
  renderStack();
  await user.click(await screen.findByRole('link', { name: '김야뿌님 정산' }));
  const status = within(await waitForTopHeading('정산 현황'));
  expect(await status.findByText('송금을 완료했어요!')).toBeVisible();
  await user.click(status.getByRole('button', { name: '뒤로가기' }));
  await waitFor(() => expect(window.location.pathname).toBe('/dining/3'));
});

it('운영 정산 목록은 로그인 안내를 제공하고 예시 금액을 표시하지 않는다', async () => {
  vi.stubEnv('DEV', false);
  window.history.replaceState({}, '', '/my/settlements');
  renderStack();
  expect(await screen.findByText('YAPP+ 앱에 로그인한 후 정산을 확인할 수 있어요.')).toBeVisible();
  expect(screen.queryByText('남은 금액 50,000원')).not.toBeInTheDocument();
});

it('프로덕션 뒤풀이 상세 직접 진입도 목록으로 복귀한다', async () => {
  const user = userEvent.setup();
  vi.stubEnv('DEV', false);
  window.history.replaceState({}, '', '/dining/1?source=home_banner');
  const events: AnalyticsEvent[] = [];
  renderStack({ native: true, capture: (event) => events.push(event) });
  const detail = within(await waitForTopHeading('참석 여부'));
  const views = () => events.filter((event) => event.name === 'dining_viewed');
  await waitFor(() => expect(views()).toHaveLength(1));
  expect(views()[0]?.properties).not.toHaveProperty('source');
  await user.click(detail.getByRole('button', { name: '뒤로가기' }));
  await waitFor(() => expect(window.location.pathname).toBe('/dining'));
  expect(screen.getByRole('tab', { name: '커뮤니티' })).toBeVisible();
  expect(screen.getByRole('tab', { name: '홈' })).toBeVisible();
  await user.click(await screen.findByRole('heading', { name: '세션 뒤풀이' }));
  await waitFor(() => expect(views().at(-1)?.properties?.source).toBe('community_list'));
  expect(window.location.search).toBe('');
});

it('회식 신청 직접 진입은 실제 상세를 조회하고 뒤로가면 부모 상세로 복귀한다', async () => {
  const user = userEvent.setup();
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties/42`, () =>
      HttpResponse.json({
        afterpartyId: 42,
        title: 'API 회식',
        content: '회식 안내',
        startsAt: '2026-12-01T10:00:00Z',
        deadline: '2026-11-30T12:00:00Z',
        state: 'OPEN',
        response: 'UNANSWERED',
        hyperlink: null,
        settlementOpen: false,
        attendingCount: null,
      }),
    ),
  );
  window.history.replaceState({}, '', '/dining/42/attendance');
  renderStack();
  const view = within(await waitForDiningSheet());
  expect(await view.findByText(/기한이 지났어요/)).toBeVisible();
  await user.keyboard('{Escape}');
  await waitFor(() => expect(window.location.pathname).toBe('/dining/42'));
  const detail = within(await waitForTopHeading('참석 여부'));
  expect(detail.getByRole('heading', { name: 'API 회식' })).toBeVisible();
  expect(detail.queryByRole('button', { name: '제출하기' })).not.toBeInTheDocument();
});

it('정산 개발 화면에서 건수를 바꿔도 실제 회식 경로에 시나리오를 넣지 않는다', async () => {
  const user = userEvent.setup();
  window.history.replaceState({}, '', '/dev/dining-settlement');
  renderStack();
  expect(await screen.findByText('아직 정산이 없어요')).toBeVisible();
  await user.click(screen.getByRole('radio', { name: '2건' }));
  expect(await screen.findByRole('heading', { name: '최야뿌님 정산' })).toBeVisible();
  expect(window.location.pathname).toBe('/dev/dining-settlement');
});

it('운영에서는 정산 개발 화면을 노출하지 않는다', async () => {
  vi.stubEnv('DEV', false);
  vi.stubEnv('VITE_API_MOCKING', 'false');
  window.history.replaceState({}, '', '/dev/dining-settlement');
  renderStack({ native: true });
  expect(await screen.findByText('페이지를 찾을 수 없어요')).toBeVisible();
  expect(screen.queryByRole('radio', { name: '2건' })).not.toBeInTheDocument();
});

it('운영 홈 배너에서 투표하고 돌아와도 배너를 유지하며 다시 누르면 응답 결과를 보여준다', async () => {
  const user = userEvent.setup();
  vi.stubEnv('DEV', false);
  vi.stubEnv('VITE_API_MOCKING', 'false');
  const events: AnalyticsEvent[] = [];
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(private notify: (entries: { intersectionRatio: number }[]) => void) {}
      observe(target: Element) {
        if (target.matches('a')) {
          this.notify([{ intersectionRatio: 1 }]);
        }
      }

      disconnect() {}
      unobserve() {}
    },
  );
  renderStack({
    native: true,

    staleTime: Infinity,
    capture: (event) => {
      if (event.name.startsWith('dining_')) {
        events.push(event);

        throw new Error('분석 전송 실패');
      }
    },
  });
  const banner = await screen.findByRole(
    'link',
    { name: '세션 뒤풀이 투표하기' },
    { timeout: 5000 },
  );
  expect(banner.getAttribute('href')?.replace(/\/$/, '')).toBe('/dining/1');
  banner.focus();
  await user.keyboard('{Enter}');
  await waitFor(() => expect(window.location.pathname).toBe('/dining/1'));
  let detail = within(await waitForTopHeading('참석 여부'));
  await user.click(detail.getByRole('radio', { name: '참석' }));
  await user.click(detail.getByRole('button', { name: '제출하기' }));
  expect(await detail.findByRole('region', { name: '참석 응답' })).toHaveTextContent('참석');
  expect(events.map((event) => event.name)).toEqual([
    'dining_banner_viewed',
    'dining_banner_clicked',
    'dining_viewed',
    'dining_rsvp_submitted',
  ]);
  expect(events[2]?.properties).toEqual({
    dining_id: '1',
    source: 'home_banner',
    survey_status: 'OPEN',
    has_responded: false,
    can_respond: true,
  });
  const hoursBeforeClose: unknown = expect.any(Number);
  expect(events[3]?.properties).toEqual({
    dining_id: '1',
    response: 'ATTENDING',
    is_edit: false,
    hours_before_close: hoursBeforeClose,
  });
  await user.click(detail.getByRole('button', { name: '뒤로가기' }));
  await waitFor(() => expect(window.location.pathname).toBe('/'));
  await user.click(await screen.findByRole('link', { name: '세션 뒤풀이 투표하기' }));
  detail = within(await waitForTopHeading('참석 여부'));
  expect(await detail.findByRole('region', { name: '참석 응답' })).toHaveTextContent('참석');
  expect(detail.queryByRole('button', { name: '제출하기' })).not.toBeInTheDocument();
  expect(detail.getByRole('link', { name: '수정' })).toBeVisible();
  expect(
    events
      .filter((event) => event.name === 'dining_banner_viewed')
      .map((event) => event.properties),
  ).toEqual([
    { dining_id: '1', has_responded: false },
    { dining_id: '1', has_responded: true },
  ]);
  expect(events.filter((event) => event.name === 'dining_rsvp_submitted')).toHaveLength(1);
});

it('홈 회식 배너는 기존 상세로 이동하고 뒤로가면 홈 미리보기로 돌아온다', async () => {
  const user = userEvent.setup();
  window.history.replaceState({}, '', '/dev/home-dining');
  renderStack();
  const link = await screen.findByRole('link', { name: '세션 뒤풀이 투표하기' });
  await user.click(link);
  await waitFor(() => expect(window.location.pathname).toBe('/dining/1'));
  const detail = within(await waitForTopHeading('참석 여부'));
  expect(detail.getByRole('heading', { name: '세션 뒤풀이' })).toBeVisible();
  await user.click(detail.getByRole('button', { name: '뒤로가기' }));
  await waitFor(() => expect(window.location.pathname).toBe('/dev/home-dining'));
});

it('운영에서는 홈 배너 개발 입력을 노출하지 않는다', async () => {
  vi.stubEnv('DEV', false);
  vi.stubEnv('VITE_API_MOCKING', 'false');
  window.history.replaceState({}, '', '/dev/home-dining');
  renderStack({ native: true });
  expect(await screen.findByText('페이지를 찾을 수 없어요')).toBeVisible();
  expect(screen.queryByRole('link', { name: '세션 뒤풀이 투표하기' })).not.toBeInTheDocument();
});

it('정산 명단 직접 진입과 개발 등록 링크가 같은 화면을 열고 상세로 복귀한다', async () => {
  const user = userEvent.setup();
  window.history.replaceState({}, '', '/dining/3/settlements/new');
  const first = renderStack();
  const roster = within(await waitForTopHeading('정산할 사람'));
  expect(await roster.findByRole('checkbox', { name: '서야뿌' })).toBeVisible();
  await user.click(roster.getByRole('button', { name: '뒤로가기' }));
  await waitFor(() => expect(window.location.pathname).toBe('/dining/3'));
  first.unmount();
  window.history.replaceState({}, '', '/dev/dining-settlement');
  renderStack();
  await user.click(await screen.findByRole('link', { name: '정산 추가하기' }));
  await waitFor(() => expect(window.location.pathname).toBe('/dining/3/settlements/new'));
  expect(await screen.findByRole('checkbox', { name: '서야뿌' })).toBeVisible();
});

it('운영 로그인 회원은 정산 명단을 열고 상세로 복귀한다', async () => {
  const user = userEvent.setup();
  vi.stubEnv('DEV', false);
  vi.stubEnv('VITE_API_MOCKING', 'false');
  window.history.replaceState({}, '', '/dining/3/settlements/new');
  renderStack({ native: true });
  const page = within(await waitForTopHeading('정산할 사람'));
  expect(await page.findByRole('checkbox', { name: '서야뿌' })).toBeVisible();
  await user.click(page.getByRole('button', { name: '뒤로가기' }));
  await waitFor(() => expect(window.location.pathname).toBe('/dining/3'));
});

it('정산 후보 조회에 실패한 채 나가면 작성 시작과 이탈을 기록하지 않는다', async () => {
  const user = userEvent.setup();
  server.use(
    http.get(
      `${apiBaseUrl}/api/afterparties/3/settlement-participants`,
      () => new HttpResponse(null, { status: 503 }),
    ),
  );
  window.history.replaceState({}, '', '/dining/3/settlements/new');
  const events: string[] = [];
  renderStack({ capture: (event) => events.push(event.name) });
  const roster = within(await waitForTopHeading('정산할 사람'));
  await roster.findByRole('button', { name: '다시 시도' });
  await user.click(roster.getByRole('button', { name: '뒤로가기' }));
  await waitFor(() => expect(window.location.pathname).toBe('/dining/3'));
  expect(events.filter((name) => name.startsWith('settlement_create_'))).toEqual([]);
});

it('정산 금액 step에서 browser back으로 명단에 돌아와도 입력 초안을 유지한다', async () => {
  const user = userEvent.setup();
  window.history.replaceState({}, '', '/dining/3/settlements/new');
  const events: AnalyticsEvent[] = [];
  renderStack({ capture: (event) => events.push(event) });
  const roster = within(await waitForTopHeading('정산할 사람'));
  await user.click(await roster.findByRole('checkbox', { name: '서야뿌' }));
  await user.click(roster.getByRole('button', { name: '다음' }));
  const amount = within(await waitForTopHeading('정산하기'));
  await user.type(amount.getByRole('textbox', { name: '총 금액' }), '2400');
  act(() => window.history.back());
  const restored = within(await waitForTopHeading('정산할 사람'));
  expect(restored.getByRole('checkbox', { name: '서야뿌' })).toBeChecked();
  await user.click(restored.getByRole('button', { name: '다음' }));
  const again = within(await waitForTopHeading('정산하기'));
  expect(again.getByRole('textbox', { name: '총 금액' })).toHaveValue('2400');
  expect(again.getByRole('textbox', { name: '1인 당 금액' })).toHaveValue('1200');
  await user.click(again.getByRole('button', { name: '뒤로가기' }));
  const last = within(await waitForTopHeading('정산할 사람'));
  const abandoned = () => events.filter((event) => event.name === 'settlement_create_abandoned');
  expect(abandoned()).toEqual([]);
  await user.click(last.getByRole('button', { name: '뒤로가기' }));
  await waitFor(() => expect(window.location.pathname).toBe('/dining/3'));
  expect(abandoned()).toEqual([
    {
      name: 'settlement_create_abandoned',
      properties: { dining_id: '3', is_edit: false, step: 'amount' },
    },
  ]);
});

it('변경한 정산 명단에서도 browser back으로 확인 없이 상세로 돌아간다', async () => {
  const user = userEvent.setup();
  window.history.replaceState({}, '', '/dining/3/settlements/new');
  const capture = vi.fn<(event: AnalyticsEvent) => void>();
  renderStack({ capture });
  const roster = within(await waitForTopHeading('정산할 사람'));
  await user.click(await roster.findByRole('checkbox', { name: '서야뿌' }));
  act(() => window.history.back());
  await waitFor(() => expect(window.location.pathname).toBe('/dining/3'));
  expect(screen.queryByRole('dialog', { name: '정산 작성을 그만둘까요?' })).not.toBeInTheDocument();
  expect(capture).toHaveBeenCalledWith({
    name: 'settlement_create_abandoned',
    properties: { dining_id: '3', is_edit: false, step: 'roster' },
  });
});

it('수정 명단에서 돌아가도 확정·이탈을 기록하지 않고 실제 종료 때 명단 도달을 기록한다', async () => {
  const user = userEvent.setup();
  window.history.replaceState({}, '', '/my/settlements/4/7/edit');
  const events: AnalyticsEvent[] = [];
  renderStack({
    capture: (event) => {
      if (
        event.name === 'settlement_create_abandoned' ||
        event.name === 'settlement_roster_confirmed'
      ) {
        events.push(event);

        throw new Error('분석 전송 실패');
      }
    },
  });
  const edit = within(await waitForTopHeading('정산 수정'));
  await user.click(await edit.findByRole('button', { name: /정산할 사람/ }));
  const roster = within(await waitForTopHeading('정산할 사람'));
  await roster.findByRole('combobox', { name: '기수' });
  await user.click(roster.getByRole('button', { name: '뒤로가기' }));
  await waitForTopHeading('정산 수정');
  expect(events).toEqual([]);
  act(() => window.history.back());
  await waitFor(() => expect(window.location.pathname).toBe('/my/settlements/4/7'));
  expect(events).toEqual([
    {
      name: 'settlement_create_abandoned',
      properties: { dining_id: '4', is_edit: true, step: 'roster' },
    },
  ]);
});

it.each([
  { withProof: false, title: '증빙 없이 정산을 등록하고 완료 안내와 증빙 없는 현황을 표시한다' },
  { withProof: true, title: '증빙을 첨부한 정산을 등록하고 현황에서 수정해도 사진을 유지한다' },
])(
  '$title',
  async ({ withProof }) => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:settlement-proof');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    window.history.replaceState({}, '', '/dining/3/settlements/new');
    const events: string[] = [];
    renderStack({
      capture: (event) => {
        if (event.name.startsWith('settlement_') && event.name !== 'settlement_status_viewed') {
          events.push(event.name);

          throw new Error('분석 전송 실패');
        }
      },
    });
    const user = userEvent.setup();
    const roster = within(await waitForTopHeading('정산할 사람'));
    await user.click(await roster.findByRole('checkbox', { name: '서야뿌' }));
    await user.click(roster.getByRole('button', { name: '다음' }));
    const amount = within(await waitForTopHeading('정산하기'));
    await user.type(amount.getByRole('textbox', { name: '총 금액' }), '2400');
    await user.click(amount.getByRole('button', { name: '은행 선택: 미선택' }));

    // happy-dom은 Drawer의 transform 계산을 구현하지 않으므로 키보드 선택으로 연결을 검증합니다.
    (await screen.findByRole('button', { name: '토스뱅크' })).focus();
    await user.keyboard('{Enter}');
    await user.type(amount.getByRole('textbox', { name: '계좌번호' }), '001-234');
    await user.type(amount.getByRole('textbox', { name: '예금주' }), '김야뿌');

    if (withProof) {
      await user.upload(
        amount.getByLabelText('증빙 사진 선택'),
        new File(['receipt'], 'receipt.png', { type: 'image/png' }),
      );
    }
    expect(amount.queryByText('대표 사진') !== null).toBe(withProof);
    await user.click(amount.getByRole('button', { name: '정산 요청하기 (1명)' }));
    expect(await screen.findByText('1명에게 정산을 요청했어요.')).toBeVisible();
    await waitFor(() => expect(window.location.pathname).toBe('/dining/3'));
    const detail = within(await waitForTopHeading('참석 여부'));
    const list = within(await detail.findByRole('list', { name: '정산 목록' }));
    expect(list.getByRole('heading', { name: '김야뿌님 정산' })).toBeVisible();
    expect(list.getByText('총 2명')).toBeVisible();
    expect(list.getByText('1,200원')).toBeVisible();
    await user.click(list.getByRole('link', { name: '김야뿌님 정산' }));
    const status = within(await waitForTopHeading('정산 현황'));
    expect(await status.findByText('1,200원 남았어요')).toBeVisible();
    expect(status.queryByRole('button', { name: '증빙 사진 1 크게 보기' }) !== null).toBe(
      withProof,
    );
    const creationEvents = [
      'settlement_create_started',
      'settlement_roster_confirmed',
      'settlement_created',
    ];
    expect(events).toEqual(creationEvents);

    if (!withProof) {
      return;
    }

    await user.click(status.getByRole('link', { name: '수정' }));
    const edit = within(await waitForTopHeading('정산 수정'));
    const total = await edit.findByRole('textbox', { name: '총 금액' });
    expect(total).toHaveValue('2400');
    await user.clear(total);
    await user.type(total, '3600');
    await user.click(edit.getByRole('button', { name: '수정하기' }));
    const screenSelector = '[data-stackflow-component-name="AppScreen"][data-activity-is-top]';
    const balance = await screen.findByText(
      '1,800원 남았어요',
      { selector: `${screenSelector} *` },
      { timeout: 5000 },
    );
    expect(balance).toBeVisible();
    const updated = balance.closest<HTMLElement>(screenSelector);

    if (!updated) {
      throw new Error('수정된 정산 현황 화면을 찾지 못했습니다.');
    }

    expect(within(updated).getByRole('button', { name: '증빙 사진 1 크게 보기' })).toBeVisible();
    expect(events).toEqual([...creationEvents, 'settlement_edit_started', 'settlement_edited']);
  },
  15000,
);

it('송금 상세 직접 진입에서 상태를 변경하고 보낼 돈 목록으로 복귀한다', async () => {
  const user = userEvent.setup();
  window.history.replaceState({}, '', '/my/settlements/1');
  renderStack();
  const first = within(
    await screen.findByRole('region', { name: '이야뿌님 정산' }, { timeout: 5000 }),
  );
  const page = within(await waitForTopHeading('뒤풀이 정산'));
  await user.click(first.getByRole('button', { name: '송금했어요' }));
  expect(await screen.findByText('1 / 2 완료')).toBeVisible();
  await user.click(page.getByRole('button', { name: '뒤로가기' }));
  await waitFor(() => expect(window.location.pathname).toBe('/my/settlements'));
});

it.each([
  { path: '/my/settlements/4', title: '뒤풀이 정산' },
  { path: '/my/settlements/4/5', title: '정산 현황' },
  { path: '/my/settlements/4/7/edit', title: '정산 수정' },
])('운영 정산 직접 진입도 인증 안내를 유지한다: $path', async ({ path, title }) => {
  vi.stubEnv('DEV', false);
  window.history.replaceState({}, '', path);
  renderStack();
  expect(
    (
      await screen.findAllByText(
        path.endsWith('/edit')
          ? 'YAPP+ 앱에 로그인한 후 정산을 수정할 수 있어요.'
          : 'YAPP+ 앱에 로그인한 후 정산을 확인할 수 있어요.',
      )
    ).length,
  ).toBeGreaterThan(0);
  await waitForTopHeading(title);
  expect(screen.queryByRole('button', { name: '송금했어요' })).not.toBeInTheDocument();
});

it.each([
  { path: '/my/settlements/1', title: '뒤풀이 정산', content: '이야뿌님 정산' },
  { path: '/my/settlements/4/5', title: '정산 현황', content: '내 정산' },
  { path: '/my/settlements/4/7/edit', title: '정산 수정', content: '총 금액' },
])('운영 로그인 회원은 정산 화면을 연다: $path', async ({ path, title, content }) => {
  vi.stubEnv('DEV', false);
  window.history.replaceState({}, '', path);
  renderStack({ native: true });
  expect(await screen.findByText(content)).toBeVisible();
  await waitForTopHeading(title);
});

it('정산 증빙은 카드별 사진을 구분하고 이동·만료·뒤로가기·재열기를 연결한다', async () => {
  const user = userEvent.setup();
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties/1/settlements/:settlementId`, ({ params }) => {
      const id = Number(params.settlementId);

      return HttpResponse.json({
        ...fakeSettlementDetailResponse(),
        participantCount: 3,
        debtorCount: 2,
        paidCount: 0,
        revision: 1,
        settlementId: id,
        creatorName: id === 1 ? '이야뿌' : '최야뿌',
        bank: 'TOSS',
        accountNumber: '1000-1234',
        accountHolder: '정산자',
        isMe: false,
        myAmount: 1000,
        paymentStatus: 'UNPAID',
        photos: (id === 1 ? [1, 2, 3] : [1]).map((imageId) => ({
          imageId,
          readUrl: imageId === 3 ? null : `https://image.yapp.test/${id}/${imageId}.jpg`,
          expiresAt: null,
          retentionExpiresAt: null,
        })),
      });
    }),
  );
  window.history.replaceState({}, '', '/my/settlements/1');
  renderStack({ staleTime: Infinity });
  await waitForTopHeading('뒤풀이 정산');
  const first = within(
    await screen.findByRole('region', { name: '이야뿌님 정산' }, { timeout: 5000 }),
  );
  const second = within(await screen.findByRole('region', { name: '최야뿌님 정산' }));
  const before = window.history.length;
  await user.click(first.getByRole('button', { name: '증빙 사진 3장 보기' }));
  let viewer = within(await screen.findByRole('dialog', { name: '이미지 전체보기' }));
  expect(viewer.getByAltText('증빙 사진 1')).toHaveAttribute(
    'src',
    'https://image.yapp.test/1/1.jpg',
  );
  await waitFor(() => expect(window.history.length).toBe(before + 1));
  await user.click(viewer.getByRole('button', { name: '다음 사진' }));
  expect(viewer.getByText('2 / 3')).toBeVisible();
  expect(viewer.getByAltText('증빙 사진 2')).toHaveAttribute(
    'src',
    'https://image.yapp.test/1/2.jpg',
  );
  await user.click(viewer.getByRole('button', { name: '다음 사진' }));
  expect(viewer.getByText('이미지를 표시하지 못했어요.')).toBeVisible();
  expect(viewer.getByText('3 / 3')).toBeVisible();
  expect(window.history.length).toBe(before + 1);
  window.history.back();
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(window.location.pathname).toBe('/my/settlements/1');
  await user.click(second.getByRole('button', { name: '증빙 사진 1장 보기' }));
  viewer = within(await screen.findByRole('dialog', { name: '이미지 전체보기' }));
  expect(viewer.getByAltText('증빙 사진 1')).toHaveAttribute(
    'src',
    'https://image.yapp.test/2/1.jpg',
  );
  await user.click(viewer.getByRole('button', { name: '전체보기 뒤로가기' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  await user.click(first.getByRole('button', { name: '증빙 사진 3장 보기' }));
  viewer = within(await screen.findByRole('dialog', { name: '이미지 전체보기' }));
  expect(viewer.getByText('1 / 3')).toBeVisible();
});

it('기본 개발 응답으로 첫 투표·수정 취소·응답 수정을 이어서 검수한다', async () => {
  window.history.replaceState({}, '', '/dining/1');
  renderStack();
  const user = userEvent.setup();
  let detail = within(await waitForTopHeading('참석 여부'));
  await user.click(await detail.findByRole('radio', { name: '참석' }));
  await user.click(detail.getByRole('button', { name: '제출하기' }));
  expect(await detail.findByText('뒤풀이')).toBeVisible();
  expect(detail.getByRole('region', { name: '참석 응답' })).toHaveTextContent('참석');
  await user.click(detail.getByRole('link', { name: '수정' }));
  let edit = within(await waitForDiningSheet());
  await user.click(edit.getByRole('radio', { name: '불참' }));
  await user.keyboard('{Escape}');
  detail = within(await waitForTopHeading('참석 여부'));
  expect(detail.getByRole('region', { name: '참석 응답' })).toHaveTextContent('참석');
  await user.click(detail.getByRole('link', { name: '수정' }));
  edit = within(await waitForDiningSheet());
  expect(await edit.findByRole('radio', { name: '참석' })).toBeChecked();
  await user.click(edit.getByRole('radio', { name: '불참' }));
  await user.click(edit.getByRole('button', { name: '수정' }));
  detail = within(await waitForTopHeading('참석 여부'));
  expect(await detail.findByRole('region', { name: '참석 응답' })).toHaveTextContent('불참');
});

it('응답 수정 직접 진입은 저장 후 부모 상세와 최신 응답·완료 안내로 복귀한다', async () => {
  const user = userEvent.setup();
  let response = 'ATTENDING';
  const deadline = new Date(Date.now() + 86_400_000).toISOString();
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties/42/attendees`, () =>
      HttpResponse.json({ afterpartyId: 42, attendingCount: 7, items: [], nextCursor: null }),
    ),
    http.get(`${apiBaseUrl}/api/afterparties/42`, () =>
      HttpResponse.json({
        afterpartyId: 42,
        title: '응답 수정 회식',
        content: '안내',
        startsAt: deadline,
        deadline,
        state: 'OPEN',
        response,
        hyperlink: null,
        settlementOpen: false,
        attendingCount: 7,
      }),
    ),
    http.put(`${apiBaseUrl}/api/afterparties/42/response`, async ({ request }) => {
      expect(await request.json()).toEqual({ response: 'NOT_ATTENDING' });
      response = 'NOT_ATTENDING';

      return HttpResponse.json({ response, respondedAt: new Date().toISOString() });
    }),
  );
  window.history.replaceState({}, '', '/dining/42/attendance');
  renderStack();
  const edit = within(await waitForDiningSheet());
  expect(await edit.findByRole('radio', { name: '참석' })).toBeChecked();
  await user.click(edit.getByRole('radio', { name: '불참' }));
  await user.click(edit.getByRole('button', { name: '수정' }));
  await waitFor(() => expect(window.location.pathname).toBe('/dining/42'));
  const detail = within(await waitForTopHeading('참석 여부'));
  const result = await detail.findByRole('region', { name: '참석 응답' });
  expect(await within(result).findByText('불참')).toBeVisible();
  expect(await screen.findByText('불참으로 수정했어요')).toBeVisible();
});

it('응답 수정의 뒤로가기·브라우저 뒤로가기는 저장하지 않고 기존 응답을 유지한다', async () => {
  const user = userEvent.setup();
  const deadline = new Date(Date.now() + 86_400_000).toISOString();
  const save = vi.fn<() => Response>(() => HttpResponse.json({ respondedAt: null }));
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties/42/attendees`, () =>
      HttpResponse.json({ afterpartyId: 42, attendingCount: 7, items: [], nextCursor: null }),
    ),
    http.get(`${apiBaseUrl}/api/afterparties/42`, () =>
      HttpResponse.json({
        afterpartyId: 42,
        title: '수정 취소 회식',
        content: '안내',
        startsAt: deadline,
        deadline,
        state: 'OPEN',
        response: 'ATTENDING',
        hyperlink: null,
        settlementOpen: false,
        attendingCount: 7,
      }),
    ),
    http.put(`${apiBaseUrl}/api/afterparties/42/response`, save),
  );
  window.history.replaceState({}, '', '/dining/42');
  renderStack();
  let detail = within(await waitForTopHeading('참석 여부'));
  await user.click(detail.getByRole('link', { name: '수정' }));
  let edit = within(await waitForDiningSheet());
  await user.click(edit.getByRole('radio', { name: '불참' }));
  await user.keyboard('{Escape}');
  detail = within(await waitForTopHeading('참석 여부'));
  expect(within(detail.getByRole('region', { name: '참석 응답' })).getByText('참석')).toBeVisible();
  await user.click(detail.getByRole('link', { name: '수정' }));
  edit = within(await waitForDiningSheet());
  expect(await edit.findByRole('radio', { name: '참석' })).toBeChecked();
  await user.click(edit.getByRole('radio', { name: '불참' }));
  act(() => window.history.back());
  await waitFor(() => expect(window.location.pathname).toBe('/dining/42'));
  await waitForTopHeading('참석 여부');
  expect(save).not.toHaveBeenCalled();
});

it('받을 돈 증빙은 선택한 사진부터 열고 전환·뒤로가기 후 명단 탭을 유지한다', async () => {
  const user = userEvent.setup();
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties/4/settlements/5`, () =>
      HttpResponse.json({
        ...fakeSettlementDetailResponse({ includeOptional: false }),
        isMe: true,
        photos: [1, 2, 3, 4, 5].map((imageId) => ({
          imageId,
          readUrl: imageId === 5 ? null : `https://image.yapp.test/${imageId}.jpg`,
          expiresAt: null,
          retentionExpiresAt: null,
        })),
      }),
    ),
  );
  window.history.replaceState({}, '', '/my/settlements/4/5');
  renderStack({ staleTime: Infinity });
  const page = within(await waitForTopHeading('정산 현황'));
  await user.click(await page.findByRole('tab', { name: '송금 완료 19' }));
  const before = window.history.length;
  await user.click(page.getByRole('button', { name: '증빙 사진 2 크게 보기' }));
  const viewer = within(await screen.findByRole('dialog', { name: '이미지 전체보기' }));
  expect(viewer.getByText('2 / 5')).toBeVisible();
  expect(viewer.getByAltText('증빙 사진 2')).toHaveAttribute(
    'src',
    'https://image.yapp.test/2.jpg',
  );
  await waitFor(() => expect(window.history.length).toBe(before + 1));
  await user.click(viewer.getByRole('button', { name: '다음 사진' }));
  expect(viewer.getByText('3 / 5')).toBeVisible();
  expect(window.history.length).toBe(before + 1);
  expect(window.location.href).not.toContain('image.yapp.test');
  window.history.back();
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(window.location.pathname).toBe('/my/settlements/4/5');
  expect(page.getByRole('tab', { name: '송금 완료 19' })).toHaveAttribute('aria-selected', 'true');
  await user.click(page.getByRole('button', { name: '증빙 사진 5 크게 보기' }));
  expect(await screen.findByText('이미지를 표시하지 못했어요.')).toBeVisible();
  await user.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  await user.click(page.getByRole('button', { name: '증빙 사진 1 크게 보기' }));
  await user.click(await screen.findByRole('button', { name: '전체보기 뒤로가기' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(page.getByRole('tab', { name: '송금 완료 19' })).toHaveAttribute('aria-selected', 'true');
});

/** 화면 이동 대신 열린 수정 모달 안에서 입력과 닫기 동작을 검증합니다. */
async function waitForDiningSheet() {
  const dialog = await screen.findByRole('dialog', { name: '참석 여부 수정' }, { timeout: 5000 });

  // happy-dom에는 실제 레이아웃·전환이 없어 SEED의 초기 이동을 해제합니다.
  dialog.style.transform = 'none';

  return dialog;
}

it('저장 중 시트를 닫아도 늦은 응답이 뒤풀이 상세를 추가로 닫지 않는다', async () => {
  const user = userEvent.setup();
  let release: (() => void) | undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const save = vi.fn<() => Promise<Response>>(async () => {
    await gate;

    return HttpResponse.json({ response: 'ATTENDING', respondedAt: new Date().toISOString() });
  });
  server.use(http.put(`${apiBaseUrl}/api/afterparties/1/response`, save));
  window.history.replaceState({}, '', '/dining/1/attendance');
  renderStack({ reducedMotion: false });
  const view = within(await waitForDiningSheet());
  await user.click(await view.findByRole('radio', { name: '참석' }));
  await user.click(view.getByRole('button', { name: '제출하기' }));
  await vi.waitFor(() => expect(save).toHaveBeenCalledTimes(1));
  await user.keyboard('{Escape}');
  await waitFor(() => expect(window.location.pathname).toBe('/dining/1'));
  await act(async () => {
    release?.();
    await gate;
  });
  await waitForTopHeading('참석 여부');
  expect(window.location.pathname).toBe('/dining/1');
});
