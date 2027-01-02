/** 소모임 상세 URL이 소유하는 열린 주차와 돌아갈 목록의 탭·검색어를 검증합니다. */
import { z } from 'zod';

/**
 * 잘못된 주차는 오류 대신 패널을 닫은 상태로 바꿉니다. 실제로 있는 주차인지는 서버 목록으로 확인합니다.
 * tab과 q는 소모임 목록으로 돌아갈 때만 사용합니다.
 */
export const gatheringDetailSearchSchema = z.object({
  week: z.int().positive().optional().catch(undefined),
  tab: z.enum(['OPERATING', 'ENDED']).optional().catch(undefined),
  q: z.string().optional().catch(undefined),
});

export type GatheringDetailSearch = z.infer<typeof gatheringDetailSearchSchema>;
