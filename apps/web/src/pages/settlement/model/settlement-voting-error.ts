/** 투표 진행 중인 신규 정산 요청 오류만 식별합니다. */
import { ApiError } from '@yapp-plus/api';
import { z } from 'zod';

const votingError = z.object({ code: z.literal('SETTLEMENT_VOTING_OPEN') });

export function isSettlementVotingOpen(error: unknown): boolean {
  return (
    error instanceof ApiError && error.status === 409 && votingError.safeParse(error.body).success
  );
}
