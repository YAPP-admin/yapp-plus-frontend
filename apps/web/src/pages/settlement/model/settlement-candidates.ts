/** 후보 응답에서 선택에 필요한 필드를 검증합니다. 요청·캐시 키는 생성 Query가 소유합니다. */
import { zSettlementPeopleResponse, zSettlementPersonResponse } from '@yapp-plus/api/generated';
import type { z } from 'zod';

// 생성 스키마의 optional을 제거하고 int64 파싱 결과를 UI 선택 상태의 number로 변환합니다.
const USER_ID = zSettlementPersonResponse.shape.userId
  .unwrap()
  .refine((id) => id > 0 && Number.isSafeInteger(Number(id)), '유효한 사용자 ID가 필요합니다.')
  .transform(Number);

// 이름과 사용자 ID가 없는 행은 선택할 수 없으므로 조회 경계에서 실패로 처리합니다.
const CANDIDATE_SCHEMA = zSettlementPersonResponse
  .required({ name: true })
  .extend({ userId: USER_ID });

/** cursor는 현재 사용하지 않습니다. cursor 없는 첫 응답을 전체 후보로 사용합니다. */
export const settlementCandidatesSchema = zSettlementPeopleResponse.extend({
  items: CANDIDATE_SCHEMA.array(),
});

/** 선택과 요청에는 후보의 userId를 사용합니다. */
export type SettlementCandidate = Pick<
  z.infer<typeof CANDIDATE_SCHEMA>,
  'userId' | 'name' | 'teamName' | 'position' | 'isMe'
>;
