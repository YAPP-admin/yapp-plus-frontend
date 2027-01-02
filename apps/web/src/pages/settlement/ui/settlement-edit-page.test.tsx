/** 수정 잠금·원본 유지·충돌·사진 변경을 생성 SDK 요청 경계에서 검증합니다. */
import { useState } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { expect, it, vi } from 'vitest';
import { detail1QueryKey, list5QueryKey } from '@yapp-plus/api/generated';
import { fakeSettlementPersonResponse } from '@yapp-plus/api/generated/faker';
import { apiBaseUrl, server } from '@/mocks/server';
import { createInitialSettlementDetail } from '@/mocks/member-settlement-status-handlers';
import { configureAnalyticsCapture, type AnalyticsEvent } from '@/shared/lib/analytics/capture';
import { SettlementEditPage } from './settlement-edit-page';

vi.mock('@/features/auth', () => ({
  isAuthenticationError: () => false,
  useNativeAuthSession: () => ({ phase: 'SIGNED_IN', apiOptions: {} }),
}));
vi.mock('@/app/navigation/back-button', () => ({
  BackButton: () => <button type="button">뒤로가기</button>,
}));

function mount(
  settlementId = '7',
  onSaved = vi.fn<() => void>(),
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } }),
) {
  function Flow() {
    const [step, setStep] = useState<'amount' | 'roster'>('amount');

    return (
      <SettlementEditPage
        diningId="4"
        settlementId={settlementId}
        step={step}
        onRosterStep={() => setStep('roster')}
        onAmountStep={() => setStep('amount')}
        onSaved={onSaved}
      />
    );
  }
  const events: AnalyticsEvent[] = [];
  configureAnalyticsCapture(client, (event) => events.push(event));

  return {
    events,
    ...render(
      <QueryClientProvider client={client}>
        <Flow />
      </QueryClientProvider>,
    ),
    onSaved,
    user: userEvent.setup(),
  };
}

it('수정 상세 조회 실패 후 복구할 때 처음 한 번 시작을 기록한다', async () => {
  server.use(
    http.get(
      `${apiBaseUrl}/api/afterparties/4/settlements/7`,
      () => new HttpResponse(null, { status: 503 }),
      { once: true },
    ),
  );
  const { user, events } = mount();
  const retry = await screen.findByRole('button', { name: '다시 시도' });
  expect(events).toEqual([]);
  await user.click(retry);
  await screen.findByLabelText('총 금액');
  expect(events).toEqual([
    { name: 'settlement_edit_started', properties: { dining_id: '4', settlement_id: '7' } },
  ]);
});

it('완료자가 있으면 금융·명단은 잠그고 사진 삭제만 전송한다', async () => {
  let body: unknown;
  server.use(
    http.put(`${apiBaseUrl}/api/afterparties/4/settlements/5`, async ({ request }) => {
      body = await request.json();

      return HttpResponse.json({
        settlementId: 5,
        isMe: true,
        myAmount: 0,
        paymentStatus: null,
        statusChangedAt: null,
      });
    }),
  );
  const { user, onSaved, events } = mount('5');
  expect(await screen.findByLabelText('총 금액')).toBeDisabled();
  expect(screen.getByLabelText('1인 당 금액')).toBeDisabled();
  expect(screen.getByLabelText('계좌번호')).toBeDisabled();
  expect(screen.getByLabelText('예금주')).toBeDisabled();
  expect(screen.getByRole('button', { name: /정산할 사람/ })).toBeDisabled();
  await user.click(screen.getByRole('button', { name: '기존 증빙 사진 1 삭제' }));
  await user.click(screen.getByRole('button', { name: '수정하기' }));
  await waitFor(() => expect(onSaved).toHaveBeenCalledOnce());
  expect(events.at(-1)).toStrictEqual({
    name: 'settlement_edited',
    properties: { settlement_id: '5', edited_fields: 'imageIds' },
  });
  expect(body).toMatchObject({
    expectedRevision: 1,
    totalAmount: 320000,
    perPersonAmount: 10000,
    accountNumber: '001-234-5678',
    imageIds: [],
  });
});

it('재조회 후에도 최초 원본과 금액·명단을 비교하고 기존 사진 ID를 유지한다', async () => {
  let body: unknown;
  server.use(
    http.put(`${apiBaseUrl}/api/afterparties/4/settlements/7`, async ({ request }) => {
      body = await request.json();

      return HttpResponse.json({
        settlementId: 7,
        isMe: true,
        myAmount: 0,
        paymentStatus: null,
        statusChangedAt: null,
      });
    }),
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const { user, onSaved, events } = mount('7', vi.fn<() => void>(), client);
  const total = await screen.findByLabelText('총 금액');
  client.setQueryData(
    detail1QueryKey({ path: { afterpartyId: 4, settlementId: 7 } }),
    (detail) => detail && { ...detail, accountHolder: '재조회', totalAmount: 84000, revision: 2 },
  );
  await user.clear(total);
  await user.type(total, '84000');
  expect(screen.getByLabelText('1인 당 금액')).toHaveValue('12000');
  await user.click(screen.getByRole('button', { name: /정산할 사람/ }));
  await user.click(await screen.findByRole('checkbox', { name: '서야뿌' }));
  await user.click(screen.getByRole('button', { name: '선택 완료' }));
  expect(screen.getByLabelText('1인 당 금액')).toHaveValue('14000');
  await user.click(screen.getByRole('button', { name: '수정하기' }));
  await waitFor(() => expect(onSaved).toHaveBeenCalledOnce());
  expect(events.at(-1)).toStrictEqual({
    name: 'settlement_edited',
    properties: {
      settlement_id: '7',
      edited_fields: 'totalAmount,perPersonAmount,recipientUserIds',
    },
  });
  expect(body).toMatchObject({
    expectedRevision: 1,
    totalAmount: 84000,
    perPersonAmount: 14000,
    recipientUserIds: [3, 4, 5, 6, 7],
    imageIds: [101],
  });
});

it('수정 중 기수와 검색을 바꿔도 선택과 필터는 명단 왕복 후 유지한다', async () => {
  const { user, events } = mount();
  await user.click(await screen.findByRole('button', { name: /정산할 사람/ }));
  const generation = await screen.findByRole('combobox', { name: '기수' });
  expect(generation).toHaveTextContent('29기');
  await user.click(generation);
  await user.click(await screen.findByRole('option', { name: '27기' }));
  expect(screen.getByRole('checkbox', { name: '서야뿌' })).toBeChecked();
  expect(screen.queryByRole('checkbox', { name: '정야뿌' })).not.toBeInTheDocument();
  await user.type(screen.getByRole('searchbox'), '서');
  await user.click(screen.getByRole('button', { name: '선택 완료' }));
  await user.click(screen.getByRole('button', { name: /정산할 사람/ }));
  expect(await screen.findByRole('combobox', { name: '기수' })).toHaveTextContent('27기');
  expect(screen.getByRole('searchbox')).toHaveValue('서');
  expect(screen.getByRole('checkbox', { name: '서야뿌' })).toBeChecked();
  expect(events).toEqual([
    { name: 'settlement_edit_started', properties: { dining_id: '4', settlement_id: '7' } },
    {
      name: 'settlement_roster_confirmed',
      properties: { dining_id: '4', is_edit: true, participant_count: 7 },
    },
  ]);
});

it('선택한 기수가 삭제되면 최신 기수를 표시하고 기존 선택은 유지한다', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const { user } = mount('7', vi.fn<() => void>(), client);
  await user.click(await screen.findByRole('button', { name: /정산할 사람/ }));
  await user.click(await screen.findByRole('combobox', { name: '기수' }));
  await user.click(await screen.findByRole('option', { name: '27기' }));
  client.setQueryData(list5QueryKey(), {
    generations: [{ generationId: 12, generationNumber: 29, generationName: '29기' }],
  });
  await waitFor(() =>
    expect(screen.getByRole('combobox', { name: '기수' })).toHaveTextContent('29기'),
  );
  expect(screen.getByRole('checkbox', { name: '서야뿌' })).toBeChecked();
});

it('기수 조회에 실패해도 수정 중인 금액을 보존하고 재시도한다', async () => {
  let fail = true;
  server.use(
    http.get(`${apiBaseUrl}/api/generations`, () =>
      fail
        ? new HttpResponse(null, { status: 503 })
        : HttpResponse.json({
            generations: [{ generationId: 12, generationNumber: 29, generationName: '29기' }],
          }),
    ),
  );
  const { user, events } = mount();
  const total = await screen.findByLabelText('총 금액');
  await user.clear(total);
  await user.type(total, '84000');
  await user.click(screen.getByRole('button', { name: /정산할 사람/ }));
  expect(await screen.findByText('정산 후보를 불러오지 못했어요.')).toBeVisible();
  fail = false;
  await user.click(screen.getByRole('button', { name: '다시 시도' }));
  expect(await screen.findByRole('combobox', { name: '기수' })).toHaveTextContent('29기');
  await user.click(screen.getByRole('button', { name: '선택 완료' }));
  expect(screen.getByLabelText('총 금액')).toHaveValue('84000');
  expect(events.map((event) => event.name)).toEqual([
    'settlement_edit_started',
    'settlement_roster_confirmed',
  ]);
});

it('후보에 없는 기존 대상과 아직 조회되지 않은 대상의 선택을 보존한다', async () => {
  let body: unknown;
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties/4/settlement-participants`, () =>
      HttpResponse.json({ afterpartyId: 4, settlementId: 7, items: [], nextCursor: null }),
    ),
    http.get(`${apiBaseUrl}/api/afterparties/4/settlements/7/recipients`, () =>
      HttpResponse.json({
        afterpartyId: 4,
        settlementId: 7,
        items: [
          {
            ...fakeSettlementPersonResponse(),
            recipientId: 100,
            userId: 3,
            name: '기존 회원',
            isMe: false,
          },
        ],
        nextCursor: null,
      }),
    ),
    http.put(`${apiBaseUrl}/api/afterparties/4/settlements/7`, async ({ request }) => {
      body = await request.json();

      return HttpResponse.json({
        settlementId: 7,
        isMe: true,
        myAmount: 0,
        paymentStatus: null,
        statusChangedAt: null,
      });
    }),
  );
  const { user, onSaved } = mount();
  await user.click(await screen.findByRole('button', { name: /정산할 사람/ }));
  expect(await screen.findByRole('button', { name: '기존 회원 선택 해제' })).toBeVisible();
  expect(screen.getByText('아직 조회되지 않은 기존 대상 5명의 선택은 유지해요.')).toBeVisible();
  expect(screen.queryByRole('checkbox', { name: '기존 회원' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: '기존 회원 선택 해제' }));
  expect(screen.queryByRole('button', { name: '기존 회원 선택 해제' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: '선택 완료' }));
  await user.click(screen.getByRole('button', { name: '수정하기' }));
  await waitFor(() => expect(onSaved).toHaveBeenCalledOnce());
  expect(body).toMatchObject({ recipientUserIds: [2, 4, 5, 6, 7] });
});

it('revision 충돌은 초안을 보존하고 같은 revision 재전송을 막는다', async () => {
  let count = 0;
  server.use(
    http.put(`${apiBaseUrl}/api/afterparties/4/settlements/7`, () => {
      count++;

      return HttpResponse.json({ code: 'SETTLEMENT_REVISION_CONFLICT' }, { status: 409 });
    }),
  );
  const { user, onSaved, events } = mount();
  const total = await screen.findByLabelText('총 금액');
  await user.clear(total);
  await user.type(total, '84000');
  await user.click(screen.getByRole('button', { name: '수정하기' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('현황으로 돌아가 다시 수정');
  expect(events).toEqual([
    { name: 'settlement_edit_started', properties: { dining_id: '4', settlement_id: '7' } },
    {
      name: 'settlement_submit_failed',
      properties: { dining_id: '4', is_edit: true, error_type: 'conflict' },
    },
  ]);
  expect(total).toHaveValue('84000');
  expect(screen.getByRole('button', { name: '수정하기' })).toBeDisabled();
  expect(count).toBe(1);
  expect(onSaved).not.toHaveBeenCalled();
});

it('저장하지 않고 나갔다 다시 열면 원본 금액과 사진을 복원한다', async () => {
  const first = mount();
  const total = await screen.findByLabelText('총 금액');
  await first.user.clear(total);
  await first.user.type(total, '84000');
  await first.user.click(screen.getByRole('button', { name: '기존 증빙 사진 1 삭제' }));
  first.unmount();
  mount();
  expect(await screen.findByLabelText('총 금액')).toHaveValue('70000');
  expect(screen.getByRole('button', { name: '기존 증빙 사진 1 삭제' })).toBeVisible();
});

it('사진만 저장한 뒤 서버 재조회에서도 완료 인원과 금융 값이 유지된다', async () => {
  const { user, onSaved, unmount } = mount('5');
  await user.click(await screen.findByRole('button', { name: '기존 증빙 사진 1 삭제' }));
  await user.click(screen.getByRole('button', { name: '수정하기' }));
  await waitFor(() => expect(onSaved).toHaveBeenCalledOnce());
  unmount();
  mount('5');
  expect(await screen.findByLabelText('총 금액')).toHaveValue('320000');
  expect(screen.getByLabelText('총 금액')).toBeDisabled();
  expect(screen.queryByRole('button', { name: '기존 증빙 사진 1 삭제' })).not.toBeInTheDocument();
});

it('기존 사진은 재업로드하지 않고 새 사진의 ID만 추가한다', async () => {
  let body: unknown;
  server.use(
    http.put(`${apiBaseUrl}/api/afterparties/4/settlements/7`, async ({ request }) => {
      body = await request.json();

      return HttpResponse.json({
        settlementId: 7,
        isMe: true,
        myAmount: 0,
        paymentStatus: null,
        statusChangedAt: null,
      });
    }),
  );
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:new-proof');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  const { user, onSaved } = mount();
  const input = await screen.findByLabelText('증빙 사진 선택');
  await user.upload(input, new File(['photo'], 'new.png', { type: 'image/png' }));
  await user.click(screen.getByRole('button', { name: '수정하기' }));
  await waitFor(() => expect(onSaved).toHaveBeenCalledOnce());
  expect(body).toMatchObject({ imageIds: [101, 1] });
});

it('기존 증빙과 새 사진을 합쳐 다섯 장까지만 허용한다', async () => {
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:new-proof');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(
    detail1QueryKey({ path: { afterpartyId: 4, settlementId: 7 } }),
    createInitialSettlementDetail(4, 7),
  );
  const { user } = mount('7', vi.fn<() => void>(), client);
  await user.upload(
    await screen.findByLabelText('증빙 사진 선택'),
    Array.from({ length: 4 }, (_, i) => new File(['photo'], `${i}.png`, { type: 'image/png' })),
  );
  expect(screen.getByText('5/5')).toBeVisible();
  await user.upload(
    screen.getByLabelText('증빙 사진 선택'),
    new File(['extra'], 'extra.png', { type: 'image/png' }),
  );
  expect(await screen.findByRole('alert')).toHaveTextContent('최대 5장');
  expect(screen.getByText('5/5')).toBeVisible();
});

it('상세 캐시가 있으면 재조회 없이 편집하고 이전 revision의 충돌은 저장 시 처리한다', async () => {
  let detailRequests = 0;
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties/4/settlements/7`, () => {
      detailRequests++;

      return new HttpResponse(null, { status: 500 });
    }),
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(detail1QueryKey({ path: { afterpartyId: 4, settlementId: 7 } }), {
    isMe: true,
    myAmount: 0,
    paymentStatus: null,
    statusChangedAt: null,
    revision: 0,
    totalAmount: 140000,
    perPersonAmount: 20000,
    bank: 'TOSS',
    accountNumber: '001-234',
    accountHolder: '이전',
    recipientUserIds: [2, 3, 4, 5, 6, 7],
    paidCount: 0,
    photos: [],
  });
  const { user, onSaved } = mount('7', vi.fn<() => void>(), client);
  expect(screen.getByLabelText('총 금액')).toHaveValue('140000');
  expect(detailRequests).toBe(0);
  await user.click(screen.getByRole('button', { name: '수정하기' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('현황으로 돌아가 다시 수정');
  expect(onSaved).not.toHaveBeenCalled();
});

it.each([403, 503])(
  '기존 명단 조회 실패 %i를 영역 안에 표시하고 재시도해도 선택을 보존한다',
  async (status) => {
    server.use(
      http.get(
        `${apiBaseUrl}/api/afterparties/4/settlements/7/recipients`,
        () => new HttpResponse(null, { status }),
      ),
    );
    const { user } = mount();
    await user.click(await screen.findByRole('button', { name: /정산할 사람/ }));
    expect(
      await screen.findByRole('heading', { name: '기존 명단을 불러오지 못했어요.' }),
    ).toBeVisible();
    const member = screen.getByRole('checkbox', { name: '서야뿌' });
    expect(member).toBeChecked();
    await user.click(member);
    server.resetHandlers();
    await user.click(screen.getByRole('button', { name: '명단 다시 시도' }));
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    expect(screen.getByRole('checkbox', { name: '서야뿌' })).not.toBeChecked();
  },
);
