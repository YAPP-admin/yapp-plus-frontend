/** 현재 TEAM 세션과 해당 사진만 조회합니다. UI와 실제 표시 기록 시점은 호출자가 소유합니다. */
import { useQuery } from '@tanstack/react-query';
import {
  find1Options,
  zUserTeamPhotoDetailResponse,
  zUserTeamPhotoResponse,
} from '@yapp-plus/api/generated';
import { useState } from 'react';
import { z } from 'zod';
import { currentWeekQueryOptions } from '@/features/team-attendance';
import { koreanTimestamp } from '@/shared/lib/korean-date-time';
import { type TeamAttendanceResult, toTeamAttendanceResult } from './team-attendance-result';
import type { TeamAttendanceResultStorage } from './team-attendance-result-storage';

// 생성 int64 변환 대신 화면이 소비하는 number ID를 검증합니다.
const ID = z.number().int().positive().max(Number.MAX_SAFE_INTEGER);
const PHOTO_SCHEMA = zUserTeamPhotoResponse.extend({
  photo: zUserTeamPhotoDetailResponse.extend({ photoId: ID }).nullable(),
});

/** 계정·홈 진입별로 새로 마운트합니다. enabled=false이면 늦은 응답도 반환하지 않습니다. */
export function useTeamAttendanceResult({
  userId,
  enabled,
  storage,
  apiOptions,
  now,
}: {
  userId: number;
  enabled: boolean;
  storage: TeamAttendanceResultStorage;
  apiOptions?: Parameters<typeof currentWeekQueryOptions>[0];
  now: number;
}) {
  const [displayedResultIdentity, setDisplayedResultIdentity] = useState<Pick<
    TeamAttendanceResult,
    'sessionId' | 'photoId' | 'kind'
  > | null>(null);
  const resultQueryOptions = {
    enabled: enabled && !displayedResultIdentity,
    staleTime: 0,
    refetchOnMount: 'always' as const,
  };
  const currentWeekQuery = useQuery({
    ...currentWeekQueryOptions(apiOptions),
    ...resultQueryOptions,
  });
  const isCurrentWeekResponseReady =
    enabled &&
    currentWeekQuery.isFetchedAfterMount &&
    !currentWeekQuery.isFetching &&
    !currentWeekQuery.isError;
  const currentSession = currentWeekQuery.data?.session;
  const isSessionEligibleForResult =
    currentSession?.type === 'TEAM' &&
    koreanTimestamp(currentSession.date, currentSession.startTime) <= now &&
    ['REJECTED', 'CHECKED_IN', 'ABSENT'].includes(currentSession.attendanceStatus);
  const teamPhotoQuery = useQuery({
    ...find1Options({
      ...apiOptions,
      path: { sessionId: currentSession?.sessionId ?? 0 },
      responseValidator: (value) => PHOTO_SCHEMA.parseAsync(value),
    }),
    ...resultQueryOptions,
    enabled: !displayedResultIdentity && isCurrentWeekResponseReady && isSessionEligibleForResult,
  });
  const isTeamPhotoResponseReady =
    teamPhotoQuery.isFetchedAfterMount && !teamPhotoQuery.isFetching && !teamPhotoQuery.isError;
  const attendanceResult =
    isCurrentWeekResponseReady &&
    isSessionEligibleForResult &&
    isTeamPhotoResponseReady &&
    currentSession &&
    teamPhotoQuery.data
      ? toTeamAttendanceResult(currentSession, teamPhotoQuery.data, now)
      : null;
  const storageScope = { userId };
  const resultToDisplay =
    attendanceResult &&
    (displayedResultIdentity
      ? displayedResultIdentity.sessionId === attendanceResult.sessionId &&
        displayedResultIdentity.photoId === attendanceResult.photoId &&
        displayedResultIdentity.kind === attendanceResult.kind
      : !storage.hasShown(storageScope, attendanceResult))
      ? attendanceResult
      : null;
  return {
    result: resultToDisplay,
    /** 실제 표시 callback에서만 기록하며 한 진입의 후보를 고정합니다. */
    markShown: () => {
      if (!enabled || !resultToDisplay || displayedResultIdentity) {
        return;
      }
      storage.markShown(storageScope, resultToDisplay);
      setDisplayedResultIdentity({
        sessionId: resultToDisplay.sessionId,
        photoId: resultToDisplay.photoId,
        kind: resultToDisplay.kind,
      });
    },
    isComplete:
      isCurrentWeekResponseReady && (!isSessionEligibleForResult || isTeamPhotoResponseReady),
    error: currentWeekQuery.error ?? teamPhotoQuery.error,
  };
}
