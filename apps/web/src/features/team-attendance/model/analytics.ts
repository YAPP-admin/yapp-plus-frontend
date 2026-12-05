/** 팀 인증의 허용 속성만 구성한다. 캐시에 없는 정보는 추가 조회하거나 추정하지 않는다. */
import type { QueryClient } from '@tanstack/react-query';
import { find1Options, find5Options } from '@yapp-plus/api/generated';
import { koreanTimestamp } from '@/shared/lib/korean-date-time';
import { currentWeekQueryOptions } from './current-week-query';
import type { SubmissionApiOptions } from './use-photo-submission';
import type { SubmissionInput } from './submission-input';

/** 안내 버튼을 누른 세션과 이미 조회된 팀 ID만 반환한다. */
export function getTeamCertStartedProperties(
  client: QueryClient,
  apiOptions: SubmissionApiOptions,
  sessionId: number,
) {
  const team = client.getQueryData(find5Options({ ...apiOptions, path: { sessionId } }).queryKey);
  return { session_id: String(sessionId), ...(team && { team_id: String(team.teamId) }) };
}

/** 제출 직전 스냅샷을 사용해 성공 뒤 캐시 무효화·재조회에 영향을 받지 않는다. */
export function getTeamCertSubmittedProperties(
  client: QueryClient,
  apiOptions: SubmissionApiOptions,
  { target, selectedMembershipIds }: Pick<SubmissionInput, 'target' | 'selectedMembershipIds'>,
) {
  const session = client.getQueryData(currentWeekQueryOptions(apiOptions).queryKey)?.session;
  const previous = client.getQueryData(
    find1Options({ ...apiOptions, path: { sessionId: target.sessionId } }).queryKey,
  );
  return {
    session_id: String(target.sessionId),
    team_id: String(target.teamId),
    tagged_member_count: selectedMembershipIds.length,
    team_size: target.members.length,
    ...(previous && { is_resubmission: previous.photo !== null }),
    ...(session?.sessionId === target.sessionId && getSessionTiming(session)),
  };
}

function getSessionTiming(session: { date: string; startTime: string }) {
  try {
    return {
      minutes_from_start: (Date.now() - koreanTimestamp(session.date, session.startTime)) / 60_000,
    };
  } catch {
    return {};
  }
}
