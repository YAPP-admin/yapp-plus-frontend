/** 정산 후보의 기수 ID 계약을 조회 경계에서 검증합니다. */
import { fakeSettlementCandidateResponse } from '@yapp-plus/api/generated/faker';
import { expect, it } from 'vitest';
import { settlementCandidatesSchema } from './settlement-candidates';

it('기수 ID를 보존하고 누락 또는 유효하지 않은 ID를 거부한다', () => {
  const candidate = {
    ...fakeSettlementCandidateResponse(),
    userId: 1,
    name: '회원',
    generationIds: [501, 12],
  };
  const response = { settlementId: null, nextCursor: null, items: [candidate] };
  expect(settlementCandidatesSchema.parse(response).items[0]?.generationIds).toEqual([501, 12]);
  expect(
    settlementCandidatesSchema.safeParse({
      ...response,
      items: [{ ...candidate, generationIds: undefined }],
    }).success,
  ).toBe(false);
  expect(
    settlementCandidatesSchema.safeParse({
      ...response,
      items: [{ ...candidate, generationIds: [0] }],
    }).success,
  ).toBe(false);
});
