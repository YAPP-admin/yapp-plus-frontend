/** 정산 화면이 공유하는 금액·명단·한국 자정 정책을 모델 계층에서 검증합니다. */
import { describe, expect, it } from 'vitest';
import {
  calculateSettlementShare,
  getSettlementOpensAt,
  isSettlementOpen,
  selectSettlementMemberIds,
  updateSettlementAmounts,
  summarizeSettlement,
  type Settlement,
} from './settlement-model';

const settlement: Settlement = {
  id: 'bill',
  diningId: 'dining',
  payerId: 'me',
  memberIds: ['me', 'a', 'b'],
  totalAmount: 10000,
  chargeAmount: 3333,
  account: { bankName: '예시은행', number: '000-000', holder: '예시회원' },
  proofs: [],
  transfers: [
    { memberId: 'a', completedAt: 1000 },
    { memberId: 'b', completedAt: null },
  ],
};

describe('정산 개시', () => {
  it.each([
    ['2026-03-21T18:30:00+09:00', '2026-03-22T00:00:00+09:00'],
    ['2026-03-31T23:59:00+09:00', '2026-04-01T00:00:00+09:00'],
    ['2026-12-31T18:30:00+09:00', '2027-01-01T00:00:00+09:00'],
    ['2028-02-29T14:00:00Z', '2028-03-01T00:00:00+09:00'],
  ])('회식 %s의 다음 한국 자정부터 열린다', (start, next) => {
    const startsAt = Date.parse(start);
    const opensAt = Date.parse(next);
    expect(getSettlementOpensAt(startsAt)).toBe(opensAt);
    expect(isSettlementOpen(startsAt, opensAt - 1)).toBe(false);
    expect(isSettlementOpen(startsAt, opensAt)).toBe(true);
  });
});

it('차수별 참석자를 합치고 본인을 고정하며 중복을 제거한다', () => {
  expect(
    selectSettlementMemberIds(
      [
        { id: 'a', attendance: { FIRST: true, SECOND: false } },
        { id: 'a', attendance: { FIRST: false, SECOND: true } },
        { id: 'b', attendance: { FIRST: false, SECOND: true } },
        { id: 'c', attendance: null },
      ],
      'me',
    ),
  ).toEqual(['me', 'a', 'b']);
});

it('본인 포함 인원으로 버림하고 소수 표시는 청구액과 분리한다', () => {
  expect(calculateSettlementShare(10000, 3)).toEqual({
    chargeAmount: 3333,
    decimalAmount: '3333.333',
  });
  expect(calculateSettlementShare(10001, 3).decimalAmount).toBe('3333.667');
});

it('명단 순서만 바뀌면 수동 금액을 유지하고 총액·명단 집합 변경 시 재계산한다', () => {
  const previous = { totalAmount: 10000, memberIds: ['me', 'a', 'b'], chargeAmount: 3500 };
  expect(updateSettlementAmounts(previous, 10000, ['b', 'a', 'me']).chargeAmount).toBe(3500);
  expect(updateSettlementAmounts(previous, 12000, ['me', 'a', 'b']).chargeAmount).toBe(4000);
  expect(updateSettlementAmounts(previous, 10000, ['me', 'a']).chargeAmount).toBe(5000);
  expect(previous.chargeAmount).toBe(3500);
});

it('본인을 송금 집계에서 제외하고 마지막 완료를 되돌리면 잠금이 풀린다', () => {
  expect(summarizeSettlement(settlement)).toEqual({
    recipientCount: 2,
    completedCount: 1,
    totalRequested: 6666,
    remainingAmount: 3333,
    amountsLocked: true,
  });
  expect(summarizeSettlement({ ...settlement, transfers: [] }).amountsLocked).toBe(false);
  expect(
    summarizeSettlement({
      ...settlement,
      transfers: [
        { memberId: 'a', completedAt: 1000 },
        { memberId: 'b', completedAt: 2000 },
      ],
    }).remainingAmount,
  ).toBe(0);
});
