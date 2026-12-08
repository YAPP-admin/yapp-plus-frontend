import { expect, it } from 'vitest';
import { zSettlementWriteRequest, zUserProfileResponse } from '@yapp-plus/api/generated';

it('생성된 int64 스키마는 안전한 정수 number만 허용한다', () => {
  const id = zUserProfileResponse.shape.userId;
  expect(id.parse(Number.MAX_SAFE_INTEGER)).toBe(Number.MAX_SAFE_INTEGER);
  expect(id.safeParse(Number.MAX_SAFE_INTEGER + 1).success).toBe(false);
  expect(id.safeParse('123').success).toBe(false);
  expect(id.safeParse(1.5).success).toBe(false);
  expect(id.safeParse(1n).success).toBe(false);
});

it('생성된 정산 금액 스키마는 명세의 최소 금액을 유지한다', () => {
  const amount = zSettlementWriteRequest.shape.totalAmount;
  expect(amount.parse(1)).toBe(1);
  expect(amount.safeParse(0).success).toBe(false);
  expect(amount.safeParse('1').success).toBe(false);
});
