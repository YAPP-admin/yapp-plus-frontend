/** 정산 이벤트의 허용 속성과 전체 집계·시간 정보의 생략 기준을 검증합니다. */
import { expect, it } from 'vitest';
import {
  createSettlementAccountCopiedEvent,
  createSettlementListViewedEvent,
  createSettlementMarkedPaidEvent,
  createSettlementPaidRevertedEvent,
  createSettlementStatusViewedEvent,
} from './settlement-payment-analytics';

it('전체 집계에서 미송금 건수와 금액만 함께 선택한다', () => {
  const total = { pendingCount: 1, pendingAmount: 16000, paidCount: 1 };
  expect(createSettlementListViewedEvent(total)).toStrictEqual({
    name: 'settlement_list_viewed',
    properties: { pending_count: 1, pending_amount: 16000 },
  });
  expect(createSettlementListViewedEvent(null)).toStrictEqual({
    name: 'settlement_list_viewed',
    properties: {},
  });
});

it('송금 대상자가 없을 때만 비율을 생략하고 미송금 상태의 0은 유지한다', () => {
  expect(createSettlementStatusViewedEvent(5, { paidCount: 0, debtorCount: 0 })).toStrictEqual({
    name: 'settlement_status_viewed',
    properties: { settlement_id: '5' },
  });
  expect(createSettlementStatusViewedEvent(5, { paidCount: 0, debtorCount: 3 })).toStrictEqual({
    name: 'settlement_status_viewed',
    properties: { settlement_id: '5', paid_ratio: 0 },
  });
});

it('복사와 되돌리기는 정산 ID만 문자열로 보낸다', () => {
  expect(createSettlementAccountCopiedEvent(7)).toStrictEqual({
    name: 'settlement_account_copied',
    properties: { settlement_id: '7' },
  });
  expect(createSettlementPaidRevertedEvent(7)).toStrictEqual({
    name: 'settlement_paid_reverted',
    properties: { settlement_id: '7' },
  });
});

const now = Date.parse('2026-03-20T12:30:00Z');

it('생성부터 송금 완료까지의 시간을 반올림하지 않는다', () => {
  expect(createSettlementMarkedPaidEvent(7, '2026-03-20T11:00:00Z', now)).toStrictEqual({
    name: 'settlement_marked_paid',
    properties: { settlement_id: '7', hours_since_created: 1.5 },
  });
});

it.each([undefined, 'invalid'])(
  '생성 시각을 알 수 없으면 경과 시간을 생략한다 (%s)',
  (createdAt) => {
    expect(createSettlementMarkedPaidEvent(7, createdAt, now)).toStrictEqual({
      name: 'settlement_marked_paid',
      properties: { settlement_id: '7' },
    });
  },
);
