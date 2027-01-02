/** 현재 TEAM 세션과 해당 사진만 조회합니다. UI와 실제 표시 기록 시점은 호출자가 소유합니다. */
import { useSuspenseQuery } from '@tanstack/react-query';
import {
  find1Options,
  type CurrentWeekSessionDetailResponse,
  zUserTeamPhotoDetailResponse,
  zUserTeamPhotoResponse,
} from '@yapp-plus/api/generated';
import { z } from 'zod';
import type { currentWeekQueryOptions } from '@/features/team-attendance';
import { koreanTimestamp } from '@/shared/lib/korean-date-time';
import { toTeamAttendanceResult } from './team-attendance-result';

// 생성 int64 변환 대신 화면이 소비하는 number ID를 검증합니다.
const ID = z.number().int().positive().max(Number.MAX_SAFE_INTEGER);
const PHOTO_SCHEMA = zUserTeamPhotoResponse.extend({
  photo: zUserTeamPhotoDetailResponse.extend({ photoId: ID }).nullable(),
});

type ApiOptions = Parameters<typeof currentWeekQueryOptions>[0];

/** 주간 세션이 결과 안내 대상일 때만 사진을 구독합니다. */
export function needsResultPhoto(session: CurrentWeekSessionDetailResponse, now: number) {
  return (
    session.type === 'TEAM' &&
    koreanTimestamp(session.date, session.startTime) <= now &&
    ['REJECTED', 'CHECKED_IN', 'ABSENT'].includes(session.attendanceStatus)
  );
}

function teamPhotoOptions(sessionId: number, apiOptions: ApiOptions) {
  return find1Options({
    ...apiOptions,
    path: { sessionId },
    responseValidator: (value) => PHOTO_SCHEMA.parseAsync(value),
  });
}

/** 조건을 충족해 마운트된 결과 영역에서만 사진을 읽습니다. */
export function useTeamAttendanceResult(
  apiOptions: ApiOptions,
  session: CurrentWeekSessionDetailResponse,
  checkedAt: number,
) {
  const photo = useSuspenseQuery(teamPhotoOptions(session.sessionId, apiOptions));

  return photo.isSuccess && !photo.isFetching
    ? toTeamAttendanceResult(session, photo.data, checkedAt)
    : null;
}
