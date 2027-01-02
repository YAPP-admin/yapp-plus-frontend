/** 계정과 활성 홈 진입의 수명을 분리해 결과 조회·표시·후속 이동을 연결합니다. */
import { focusManager, type UseQueryResult } from '@tanstack/react-query';
import { useFlow } from '@stackflow/react';
import { Suspense, useState, useSyncExternalStore } from 'react';
import type {
  CurrentWeekSessionDetailResponse,
  CurrentWeekSessionResponse,
} from '@yapp-plus/api/generated';
import { LocalErrorBoundary } from '@/shared/ui/local-error-boundary';
import { useNativeAuthSession } from '@/features/auth';
import { useScreenActiveContext } from '@/shared/lib/screen-activity';
import {
  createTeamAttendanceResultStorage,
  type TeamAttendanceResultStorage,
} from '../model/team-attendance-result-storage';
import type { TeamAttendanceResult as AttendanceResult } from '../model/team-attendance-result';
import { needsResultPhoto, useTeamAttendanceResult } from '../model/use-team-attendance-result';
import { TeamAttendanceResultSheet } from './team-attendance-result-sheet';

const subscribeFocus = (notify: () => void) => focusManager.subscribe(notify);
const isFocused = () => focusManager.isFocused();

type WeekState = Pick<
  UseQueryResult<CurrentWeekSessionResponse, unknown>,
  'data' | 'dataUpdatedAt' | 'isSuccess' | 'isFetching'
>;

/** 인증된 계정만 조회합니다. 계정·로그인 세션 변경 시 메모리 표시 이력도 폐기합니다. */
export function TeamAttendanceResult({ week }: { week: WeekState }) {
  const { session, phase } = useNativeAuthSession();

  return phase === 'SIGNED_IN' && session ? (
    <AccountResult
      key={`${session.userId}:${session.sessionId}`}
      userId={session.userId}
      week={week}
    />
  ) : null;
}

function AccountResult({ userId, week }: { userId: number; week: WeekState }) {
  const [storage] = useState(createTeamAttendanceResultStorage);
  const session = week.data?.session;

  if (!session || !needsResultPhoto(session, week.dataUpdatedAt)) {
    return null;
  }

  return (
    <LocalErrorBoundary resetKeys={[session.sessionId, week.dataUpdatedAt]} fallback={null}>
      <Suspense fallback={null}>
        <PhotoResult
          userId={userId}
          storage={storage}
          session={session}
          checkedAt={week.dataUpdatedAt}
          canShow={week.isSuccess && !week.isFetching}
        />
      </Suspense>
    </LocalErrorBoundary>
  );
}

function PhotoResult({
  userId,
  storage,
  session,
  checkedAt,
  canShow,
}: {
  userId: number;
  storage: TeamAttendanceResultStorage;
  session: CurrentWeekSessionDetailResponse;
  checkedAt: number;
  canShow: boolean;
}) {
  const { apiOptions } = useNativeAuthSession();
  const result = useTeamAttendanceResult(apiOptions, session, checkedAt);
  const active = useScreenActiveContext();
  const focused = useSyncExternalStore(subscribeFocus, isFocused, () => false);

  return canShow && active && focused && result ? (
    <ResultEntry
      key={`${result.sessionId}:${result.photoId}:${result.kind}`}
      result={result}
      userId={userId}
      storage={storage}
    />
  ) : null;
}

function ResultEntry({
  userId,
  storage,
  result,
}: {
  userId: number;
  storage: TeamAttendanceResultStorage;
  result: AttendanceResult;
}) {
  const flow = useFlow();
  const [open, setOpen] = useState(() => !storage.hasShown({ userId }, result));

  if (!open) {
    return null;
  }

  return (
    <TeamAttendanceResultSheet
      result={result}
      open
      onShown={() => storage.markShown({ userId }, result)}
      onOpenChange={setOpen}
      onReupload={(sessionId) => flow.push('TeamAttendanceGuide', { sessionId: String(sessionId) })}
      onContact={() => window.location.assign('https://pf.kakao.com/_aGxofd')}
    />
  );
}
