/** 생성 일정 계약에 화면이 사용하는 시간 문자열 형식 검증을 보강합니다. */
import {
  zCurrentGenerationSessionItemResponse,
  zCurrentGenerationSessionsResponse,
} from '@yapp-plus/api/generated';

const sessionSchema = zCurrentGenerationSessionItemResponse.extend({
  startTime: zCurrentGenerationSessionItemResponse.shape.startTime.regex(
    /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/,
  ),
  endTime: zCurrentGenerationSessionItemResponse.shape.endTime.regex(
    /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/,
  ),
});

/** 응답의 date·endDate를 유지하고 시간은 HH:mm 또는 HH:mm:ss만 허용합니다. */
export const scheduleSchema = zCurrentGenerationSessionsResponse.extend({
  sessions: sessionSchema.array(),
});
