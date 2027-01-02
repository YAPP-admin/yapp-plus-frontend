/** 홈과 사진 제출 진입이 같은 현재 세션 계약을 검증한다. 주간 밖의 선택 세션도 허용한다. */
import { z } from 'zod';
import {
  zCurrentWeekSessionDetailResponse,
  zCurrentWeekSessionResponse,
} from '@yapp-plus/api/generated';

const sessionSchema = zCurrentWeekSessionDetailResponse.extend({
  // 운영 서버가 새 출결 표시 필드를 제공하기 전에는 미확정 상태를 사용합니다.
  attendanceDisplayStatus:
    zCurrentWeekSessionDetailResponse.shape.attendanceDisplayStatus.default(null),
  sessionId: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  startTime: zCurrentWeekSessionDetailResponse.shape.startTime.regex(
    /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/,
  ),
  endTime: zCurrentWeekSessionDetailResponse.shape.endTime.regex(
    /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/,
  ),
});

/** SDK·Activity가 소비하는 양의 안전한 number ID를 검증한다. */
export const currentWeekSchema = zCurrentWeekSessionResponse.extend({
  session: sessionSchema.nullable(),
});
