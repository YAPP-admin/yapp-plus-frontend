/** 소모임 상세 URL이 소유하는 열린 주차를 검증합니다. */
import { z } from 'zod';

/** 잘못된 주차는 오류 대신 패널을 닫은 상태로 바꿉니다. 실제로 있는 주차인지는 서버 목록으로 확인합니다. */
export const gatheringDetailSearchSchema = z.object({
  week: z.int().positive().optional().catch(undefined),
});
