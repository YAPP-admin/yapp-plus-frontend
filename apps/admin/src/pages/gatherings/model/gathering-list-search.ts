/** 소모임 목록의 탭을 URL에서 읽습니다. 잘못된 값은 기본값으로 바꿉니다. */
import { z } from 'zod';

export const gatheringListSearchSchema = z.object({
  tab: z.enum(['OPERATING', 'ENDED']).default('OPERATING').catch('OPERATING'),
});

export type GatheringListSearch = z.infer<typeof gatheringListSearchSchema>;

/** 기본값과 같은 조건은 URL에 남기지 않습니다. */
export const gatheringListSearchDefaults: GatheringListSearch = { tab: 'OPERATING' };
