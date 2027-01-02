/** 서버 계좌 계약의 경계 길이와 코드포인트 계산을 검증합니다. */
import { expect, it } from 'vitest';
import { settlementAccountHolderSchema, settlementAccountNumberSchema } from './settlement-form';

it('계좌번호는 trim 후 1~50자의 숫자·하이픈 문자열로 보존한다', () => {
  expect(settlementAccountNumberSchema.parse(' 001-23 ')).toBe('001-23');
  expect(settlementAccountNumberSchema.safeParse('0'.repeat(50)).success).toBe(true);

  for (const value of ['', ' ', '1'.repeat(51), '123a', '12 34']) {
    expect(settlementAccountNumberSchema.safeParse(value).success).toBe(false);
  }
});
it('예금주는 trim 후 1~100코드포인트이고 UTF-16 길이로 제한하지 않는다', () => {
  expect(settlementAccountHolderSchema.parse(' 김야뿌 ')).toBe('김야뿌');
  expect(settlementAccountHolderSchema.safeParse('𠮷'.repeat(100)).success).toBe(true);
  expect(settlementAccountHolderSchema.safeParse('𠮷'.repeat(101)).success).toBe(false);
  expect(settlementAccountHolderSchema.safeParse('  ').success).toBe(false);
});
