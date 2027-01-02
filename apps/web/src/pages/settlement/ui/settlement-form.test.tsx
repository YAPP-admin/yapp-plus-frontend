/** 명단과 금액 step의 폼 수명·재계산·검증을 실제 생성 Query 응답에 연결해 확인합니다. */
import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import { isPhotoPickerSupported, pickPhotos } from '@yapp-plus/app-bridge/web';
import type { PickPhotosResult } from '@yapp-plus/app-bridge';
import type * as PhotoBridge from '@yapp-plus/app-bridge/web';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { find3QueryKey, list5QueryKey, participants2QueryKey } from '@yapp-plus/api/generated';
import { apiBaseUrl, server } from '@/mocks/server';
import {
  createSettlementCandidatesFixture,
  createSettlementGenerationsFixture,
} from '@/mocks/member-dining-handlers';
import { profileFixture } from '@/mocks/member-profile-handlers';
import { configureAnalyticsCapture, type AnalyticsEvent } from '@/shared/lib/analytics/capture';
import { SettlementCreatePage } from './settlement-create-page';

vi.mock('@/app/navigation/back-button', () => ({
  BackButton: () => <button type="button">뒤로가기</button>,
}));
vi.mock('@yapp-plus/app-bridge/web', async (importOriginal) => ({
  ...(await importOriginal<typeof PhotoBridge>()),
  isPhotoPickerSupported: vi.fn<typeof isPhotoPickerSupported>(() => false),
  pickPhotos: vi.fn<typeof pickPhotos>(),
}));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.mocked(isPhotoPickerSupported).mockReturnValue(false);
});

function FormFlow() {
  const [step, setStep] = useState<'roster' | 'amount'>('roster');

  return (
    <SettlementCreatePage
      diningId="3"
      step={step}
      onAmountStep={() => setStep('amount')}
      onRosterStep={() => setStep('roster')}
    />
  );
}
function mount(client = new QueryClient({ defaultOptions: { queries: { retry: false } } })) {
  vi.stubEnv('VITE_API_MOCKING', 'true');

  return render(
    <QueryClientProvider client={client}>
      <FormFlow />
    </QueryClientProvider>,
  );
}

function mountWithLoadedData() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(find3QueryKey(), profileFixture);
  client.setQueryData(list5QueryKey(), createSettlementGenerationsFixture());
  client.setQueryData(
    participants2QueryKey({ path: { afterpartyId: 3 } }),
    createSettlementCandidatesFixture(3),
  );

  return mount(client);
}

it('첫 조회 실패를 복구한 뒤에만 작성을 시작하고 화면을 다시 열면 새로 기록한다', async () => {
  const user = userEvent.setup();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const events: AnalyticsEvent[] = [];
  configureAnalyticsCapture(client, (event) => events.push(event));
  server.use(
    http.get(`${apiBaseUrl}/api/generations`, () => new HttpResponse(null, { status: 503 }), {
      once: true,
    }),
  );
  const view = mount(client);
  const retry = await screen.findByRole('button', { name: '다시 시도' });
  expect(events).toEqual([]);
  await user.click(retry);
  await screen.findByRole('checkbox', { name: '서야뿌' });
  const started = { name: 'settlement_create_started', properties: { dining_id: '3' } };
  expect(events).toEqual([started]);
  const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
  document.dispatchEvent(new Event('visibilitychange'));
  visibility.mockRestore();
  document.dispatchEvent(new Event('visibilitychange'));
  expect(events).toEqual([started]);
  view.unmount();
  mount(client);
  await screen.findByRole('checkbox', { name: '서야뿌' });
  expect(events).toEqual([started, started]);
});

it('기수 조회 오류를 복구해도 등록 초안을 유지한다', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const events: AnalyticsEvent[] = [];
  configureAnalyticsCapture(client, (event) => events.push(event));
  const user = userEvent.setup();
  mount(client);
  await user.click(await screen.findByRole('checkbox', { name: '서야뿌' }));
  await user.click(screen.getByRole('button', { name: '다음' }));
  await user.type(screen.getByRole('textbox', { name: '총 금액' }), '1200');
  server.use(
    http.get(`${apiBaseUrl}/api/generations`, () => new HttpResponse(null, { status: 503 })),
  );
  act(() => client.removeQueries({ queryKey: list5QueryKey() }));
  await user.click(screen.getByRole('button', { name: '뒤로가기' }));
  expect(await screen.findByText('정산 후보를 불러오지 못했어요.')).toBeVisible();
  server.use(
    http.get(`${apiBaseUrl}/api/generations`, () =>
      HttpResponse.json({
        generations: [{ generationId: 12, generationNumber: 29, generationName: '29기' }],
      }),
    ),
  );
  await user.click(screen.getByRole('button', { name: '다시 시도' }));
  expect(await screen.findByRole('checkbox', { name: '서야뿌' })).toBeChecked();
  await user.click(screen.getByRole('button', { name: '다음' }));
  expect(screen.getByRole('textbox', { name: '총 금액' })).toHaveValue('1200');
  const confirmed = {
    name: 'settlement_roster_confirmed',
    properties: { dining_id: '3', is_edit: false, participant_count: 2 },
  };
  expect(events).toEqual([
    { name: 'settlement_create_started', properties: { dining_id: '3' } },
    confirmed,
    confirmed,
  ]);
});

it('네이티브 사진 준비 중에는 제출을 막고 취소 뒤 다시 허용한다', async () => {
  vi.mocked(isPhotoPickerSupported).mockReturnValue(true);
  let resolve!: (value: PickPhotosResult) => void;
  vi.mocked(pickPhotos).mockReturnValue(
    new Promise((done) => {
      resolve = done;
    }),
  );
  mountWithLoadedData();
  const user = userEvent.setup();
  await user.click(await screen.findByRole('checkbox', { name: '서야뿌' }));
  await user.click(screen.getByRole('button', { name: '다음' }));
  await user.click(screen.getByRole('button', { name: '증빙 사진 추가' }));
  expect(await screen.findByRole('status')).toHaveTextContent('사진을 준비하고 있어요');
  expect(screen.getByRole('button', { name: '정산 요청하기 (1명)' })).toBeDisabled();
  await act(async () => {
    resolve({ status: 'CANCELLED' });
    await Promise.resolve();
  });
  await waitFor(() =>
    expect(screen.getByRole('button', { name: '정산 요청하기 (1명)' })).toBeEnabled(),
  );
});

it('본인 외 대상을 선택한 뒤 나누며 소수 표시는 청구액을 바꾸지 않는다', async () => {
  mountWithLoadedData();
  const user = userEvent.setup();
  const first = await screen.findByRole('checkbox', { name: '서야뿌' });
  expect(screen.getByRole('button', { name: '다음' })).toBeDisabled();
  await user.click(first);
  await user.click(screen.getByRole('checkbox', { name: '정야뿌' }));
  await user.click(screen.getByRole('button', { name: '다음' }));
  await user.type(screen.getByRole('textbox', { name: '총 금액' }), '1000');
  expect(screen.getByRole('textbox', { name: '1인 당 금액' })).toHaveValue('333');
  await user.click(screen.getByRole('checkbox', { name: '소수점 포함 금액보기' }));
  expect(screen.getByText('333.333원')).toBeVisible();
  expect(screen.getByRole('textbox', { name: '1인 당 금액' })).toHaveValue('333');
  await user.click(screen.getByRole('button', { name: '정산 요청하기 (2명)' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('은행·계좌·예금주');
});

it('단순 명단 왕복은 수동 금액을 보존하고 대상 변경·총액 변경은 다시 계산한다', async () => {
  mountWithLoadedData();
  const user = userEvent.setup();
  await user.click(await screen.findByRole('checkbox', { name: '서야뿌' }));
  await user.click(screen.getByRole('button', { name: '다음' }));
  await user.type(screen.getByRole('textbox', { name: '총 금액' }), '1200');
  await user.clear(screen.getByRole('textbox', { name: '1인 당 금액' }));
  await user.type(screen.getByRole('textbox', { name: '1인 당 금액' }), '550');
  await user.click(screen.getByRole('button', { name: /정산할 사람 2명/ }));
  await user.click(screen.getByRole('button', { name: '다음' }));
  expect(screen.getByRole('textbox', { name: '1인 당 금액' })).toHaveValue('550');
  await user.click(screen.getByRole('button', { name: '뒤로가기' }));
  await user.click(screen.getByRole('checkbox', { name: '정야뿌' }));
  await user.click(screen.getByRole('button', { name: '다음' }));
  expect(screen.getByRole('textbox', { name: '총 금액' })).toHaveValue('1200');
  expect(screen.getByRole('textbox', { name: '1인 당 금액' })).toHaveValue('400');
  await user.clear(screen.getByRole('textbox', { name: '총 금액' }));
  await user.type(screen.getByRole('textbox', { name: '총 금액' }), '1500');
  expect(screen.getByRole('textbox', { name: '1인 당 금액' })).toHaveValue('500');
});

it('금액 오류는 blur 뒤 표시하고 잘못된 입력으로 NaN·소수 청구액을 만들지 않는다', async () => {
  mountWithLoadedData();
  const user = userEvent.setup();
  await user.click(await screen.findByRole('checkbox', { name: '서야뿌' }));
  await user.click(screen.getByRole('button', { name: '다음' }));
  const total = screen.getByRole('textbox', { name: '총 금액' });
  expect(total).not.toHaveAttribute('aria-invalid', 'true');
  await user.type(total, 'abc');
  expect(total).not.toHaveAttribute('aria-invalid', 'true');
  await user.tab();
  expect(total).toHaveAttribute('aria-invalid', 'true');
  expect(screen.getByText('원 단위 숫자를 입력해 주세요.')).toBeVisible();
  expect(screen.getByRole('textbox', { name: '1인 당 금액' })).toHaveValue('0');
  await user.clear(total);
  await user.type(total, '100');
  expect(total).not.toHaveAttribute('aria-invalid', 'true');
  const charge = screen.getByRole('textbox', { name: '1인 당 금액' });
  await user.clear(charge);
  await user.type(charge, '1.5');
  await user.tab();
  expect(charge).toHaveAttribute('aria-invalid', 'true');
});

it('은행과 계좌는 시트를 닫거나 명단을 왕복해도 유지하고 잘못된 계좌 문자는 blur 뒤 안내한다', async () => {
  mountWithLoadedData();
  const user = userEvent.setup();
  await user.click(await screen.findByRole('checkbox', { name: '서야뿌' }));
  await user.click(screen.getByRole('button', { name: '다음' }));
  const amountForm = screen.getByRole('form', { name: '정산 금액 입력' });
  await user.click(screen.getByRole('button', { name: '은행 선택: 미선택' }));

  // Stackflow의 transform·스크롤 영역에 시트가 갇히지 않도록 폼 밖에 렌더링합니다.
  const bankDialog = await screen.findByRole('dialog', { name: '은행 선택' });
  expect(amountForm).not.toContainElement(bankDialog);
  await user.click(await screen.findByRole('button', { name: '토스뱅크' }));
  const number = screen.getByRole('textbox', { name: '계좌번호' });
  await user.type(number, '001-234');
  await user.type(screen.getByRole('textbox', { name: '예금주' }), '김야뿌');
  await user.click(screen.getByRole('button', { name: '은행 선택: 토스뱅크' }));
  await user.keyboard('{Escape}');
  await user.click(screen.getByRole('button', { name: /정산할 사람 2명/ }));
  await user.click(screen.getByRole('button', { name: '다음' }));
  expect(screen.getByRole('button', { name: '은행 선택: 토스뱅크' })).toBeVisible();
  expect(screen.getByRole('textbox', { name: '계좌번호' })).toHaveValue('001-234');
  expect(screen.getByRole('textbox', { name: '예금주' })).toHaveValue('김야뿌');
  await user.type(screen.getByRole('textbox', { name: '계좌번호' }), 'a');
  await user.tab();
  expect(screen.getByText('계좌번호는 숫자와 하이픈만 입력해 주세요.')).toBeVisible();
  await user.clear(screen.getByRole('textbox', { name: '계좌번호' }));
  await user.type(screen.getByRole('textbox', { name: '계좌번호' }), '000-123');
  expect(screen.getByRole('textbox', { name: '계좌번호' })).not.toHaveAttribute(
    'aria-invalid',
    'true',
  );
});

it('입력을 제출하고 서버 거절 시 초안을 유지한 채 다시 제출할 수 있다', async () => {
  let count = 0;
  server.use(
    http.post(`${apiBaseUrl}/api/afterparties/3/settlements`, async ({ request }) => {
      count += 1;
      expect(await request.json()).toMatchObject({
        totalAmount: 1000,
        perPersonAmount: 500,
        bank: 'TOSS',
        accountNumber: '001-234',
        accountHolder: '김야뿌',
        recipientUserIds: [2],
        imageIds: [],
      });

      return HttpResponse.json({ message: '등록 불가' }, { status: 400 });
    }),
  );
  mount();
  const user = userEvent.setup();
  await user.click(await screen.findByRole('checkbox', { name: '서야뿌' }));
  await user.click(screen.getByRole('button', { name: '다음' }));
  await user.type(screen.getByRole('textbox', { name: '총 금액' }), '1000');
  await user.click(screen.getByRole('button', { name: '은행 선택: 미선택' }));
  await user.click(await screen.findByRole('button', { name: '토스뱅크' }));
  await user.type(screen.getByRole('textbox', { name: '계좌번호' }), '001-234');
  await user.type(screen.getByRole('textbox', { name: '예금주' }), '김야뿌');
  await user.click(screen.getByRole('button', { name: '정산 요청하기 (1명)' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('등록하지 못');
  expect(screen.getByRole('textbox', { name: '계좌번호' })).toHaveValue('001-234');
  await user.click(screen.getByRole('button', { name: '정산 요청하기 (1명)' }));
  await waitFor(() => expect(count).toBe(2));
});
