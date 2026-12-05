/** 홈과 사진 제출 진입이 같은 현재 세션 계약을 검증한다. 주간 밖의 선택 세션도 허용한다. */
import { z } from 'zod';
import {
  zCurrentWeekSessionDetailResponse,
  zCurrentWeekSessionResponse,
} from '@yapp-plus/api/generated';

const sessionSchema = zCurrentWeekSessionDetailResponse.extend({
  sessionId: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  startTime: zCurrentWeekSessionDetailResponse.shape.startTime.regex(
    /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/,
  ),
  endTime: zCurrentWeekSessionDetailResponse.shape.endTime.regex(
    /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/,
  ),
});

/** 생성 int64의 bigint 변환 대신 SDK·Activity가 소비하는 안전한 number ID를 반환한다. */
export const currentWeekSchema = zCurrentWeekSessionResponse.extend({
  session: sessionSchema.nullable(),
});
