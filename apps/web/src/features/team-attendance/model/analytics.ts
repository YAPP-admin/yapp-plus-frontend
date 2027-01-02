/** 팀 인증 이벤트의 허용 속성만 구성한다. 캐시 조회와 기록 시점은 선택·제출 훅이 담당한다. */
import type { CurrentWeekSessionDetailResponse } from '@yapp-plus/api/generated';
import { koreanTimestamp } from '@/shared/lib/korean-date-time';
import type { getPhotoPickerFailureType } from '@/shared/lib/use-photo-picker';
import type { SubmissionError } from './submission-input';

type TeamCertStartedEvent = {
  name: 'team_cert_started';
  properties: { session_id: string; team_id?: string };
};

type FailureType = ReturnType<typeof getPhotoPickerFailureType> | SubmissionError['kind'];
type TeamCertUploadFailedEvent = {
  name: 'team_cert_upload_failed';
  properties: { error_type: FailureType; file_size_mb?: number };
};

type TeamCertSubmittedEvent = {
  name: 'team_cert_submitted';
  properties: {
    session_id: string;
    team_id: string;
    tagged_member_count: number;
    team_size: number;
    is_resubmission?: boolean;
    minutes_from_start?: number;
  };
};

type SessionTiming = Pick<CurrentWeekSessionDetailResponse, 'sessionId' | 'date' | 'startTime'>;

/** 안내 버튼을 누른 세션과 이미 조회된 팀 ID만 기록한다. */
export function createTeamCertStartedEvent(
  sessionId: number,
  teamId?: number,
): TeamCertStartedEvent {
  return {
    name: 'team_cert_started',
    properties: {
      session_id: String(sessionId),
      ...(teamId !== undefined && { team_id: String(teamId) }),
    },
  };
}

/** 파일 크기를 확인할 수 있을 때만 바이트를 십진 MB로 변환한다. */
export function createTeamCertUploadFailedEvent(
  errorType: FailureType,
  sizeBytes?: number,
): TeamCertUploadFailedEvent {
  return {
    name: 'team_cert_upload_failed',
    properties: {
      error_type: errorType,
      ...(sizeBytes !== undefined && { file_size_mb: sizeBytes / 1_000_000 }),
    },
  };
}

/** 제출 직전의 인원 수와 세션 정보만 사용한다. 이전 사진 조회 이력이 없으면 재제출 여부를 생략한다. */
export function createTeamCertSubmittedEvent(input: {
  sessionId: number;
  teamId: number;
  taggedMemberCount: number;
  teamSize: number;
  isResubmission?: boolean;
  session: SessionTiming | null;
  now: number;
}): TeamCertSubmittedEvent {
  const { sessionId, teamId, taggedMemberCount, teamSize, isResubmission, session, now } = input;

  return {
    name: 'team_cert_submitted',
    properties: {
      session_id: String(sessionId),
      team_id: String(teamId),
      tagged_member_count: taggedMemberCount,
      team_size: teamSize,
      ...(isResubmission !== undefined && { is_resubmission: isResubmission }),
      ...(session?.sessionId === sessionId && getSessionTiming(session, now)),
    },
  };
}

function getSessionTiming(session: SessionTiming, now: number) {
  try {
    return {
      minutes_from_start: (now - koreanTimestamp(session.date, session.startTime)) / 60_000,
    };
  } catch {
    return {};
  }
}
