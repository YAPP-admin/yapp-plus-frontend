/** 일정 응답의 시작 날짜를 정규화하고 화면에서 사용할 수 있는 값만 통과시킵니다. */
import {
  zCurrentGenerationSessionItemResponse,
  zCurrentGenerationSessionsResponse,
} from '@yapp-plus/api/generated';
import { z } from 'zod';

const sessionSchema = z.preprocess(
  (value) => {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      return value;
    }
    const startDate = 'startDate' in value ? value.startDate : undefined;
    const date = 'date' in value ? value.date : undefined;
    return { ...value, date: startDate ?? date };
  },
  zCurrentGenerationSessionItemResponse.extend({
    sessionId: zCurrentGenerationSessionItemResponse.shape.sessionId
      .refine((id) => Number.isSafeInteger(Number(id)), '정밀도를 보장할 수 없는 세션 ID입니다.')
      .transform(Number),
    startTime: zCurrentGenerationSessionItemResponse.shape.startTime.regex(
      /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/,
    ),
    endTime: zCurrentGenerationSessionItemResponse.shape.endTime.regex(
      /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/,
    ),
  }),
);

/** startDate ?? date를 date로 반환하며, 종료 날짜가 없는 응답의 시간 역전은 허용합니다. */
export const scheduleSchema = zCurrentGenerationSessionsResponse.extend({
  generationId: zCurrentGenerationSessionsResponse.shape.generationId
    .refine((id) => Number.isSafeInteger(Number(id)), '정밀도를 보장할 수 없는 기수 ID입니다.')
    .transform(Number),
  sessions: sessionSchema.array(),
});
