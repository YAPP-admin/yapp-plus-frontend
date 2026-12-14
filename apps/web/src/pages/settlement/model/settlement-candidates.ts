/** 후보 응답에서 선택에 필요한 필드를 검증합니다. 요청·캐시 키는 생성 Query가 소유합니다. */
import {
  zSettlementCandidatesResponse,
  zSettlementCandidateResponse,
} from '@yapp-plus/api/generated';
import { z } from 'zod';

// 생성 스키마의 optional을 제거하고 양의 안전한 사용자 ID만 허용합니다.
const USER_ID = zSettlementCandidateResponse.shape.userId
  .unwrap()
  .refine((id) => id > 0 && Number.isSafeInteger(id), '유효한 사용자 ID가 필요합니다.');

// 이름과 사용자 ID가 없는 행은 선택할 수 없으므로 조회 경계에서 실패로 처리합니다.
const CANDIDATE_SCHEMA = zSettlementCandidateResponse.required({ name: true }).extend({
  userId: USER_ID,
  generationIds: z.array(z.number().int().positive().max(Number.MAX_SAFE_INTEGER)),
});

/** cursor는 현재 사용하지 않습니다. cursor 없는 첫 응답을 전체 후보로 사용합니다. */
export const settlementCandidatesSchema = zSettlementCandidatesResponse.extend({
  items: CANDIDATE_SCHEMA.array(),
});

/** 선택과 요청에는 후보의 userId를 사용합니다. */
export type SettlementCandidate = Pick<
  z.infer<typeof CANDIDATE_SCHEMA>,
  'userId' | 'name' | 'teamName' | 'position' | 'isMe'
> & { generationIds?: number[] };
