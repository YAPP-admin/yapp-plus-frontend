/** 생성 API의 본인 출결을 홈 결과 안내로 변환합니다. 조회 실패와 표시 이력은 호출자가 관리합니다. */
import type {
  CurrentWeekSessionDetailResponse,
  UserTeamPhotoResponse,
} from '@yapp-plus/api/generated';
import { koreanTimestamp } from '@/shared/lib/korean-date-time';

/** 최신 사진 ID와 개인 결과·반려 후속 행동만 제공합니다. 사유는 UI 고정 문구이므로 서버 사유를 전달하지 않습니다. */
export type TeamAttendanceResult = {
  sessionId: number;
  photoId: number | null;
} & (
  | { kind: 'ABSENT' | 'COMPLETED' }
  | {
      kind: 'REJECTED';
      deadline: number;
      canSubmitTeamPhoto: boolean;
    }
);

/** 시작된 팀 세션의 정상 조회 응답만 받습니다. 개인 확정 출결을 사진 심사보다 우선합니다. */
export function toTeamAttendanceResult(
  session: CurrentWeekSessionDetailResponse | null,
  { photo }: UserTeamPhotoResponse,
  now: number,
): TeamAttendanceResult | null {
  if (session?.type !== 'TEAM' || now < koreanTimestamp(session.date, session.startTime)) {
    return null;
  }
  const base = {
    sessionId: session.sessionId,
    photoId: photo?.photoId ?? null,
  };

  switch (session.attendanceStatus) {
    case 'ABSENT':
      return { ...base, kind: 'ABSENT' };
    case 'CHECKED_IN':
      return { ...base, kind: 'COMPLETED' };
    case 'REJECTED': {
      if (photo?.status !== 'REJECTED' || !photo.selectedMe) {
        return null;
      }

      return {
        ...base,
        kind: 'REJECTED',
        deadline: koreanTimestamp(session.endDate, session.endTime),
        canSubmitTeamPhoto: session.canSubmitTeamPhoto,
      };
    }
    case 'AVAILABLE':
    case 'NOT_ELIGIBLE':
    case 'NOT_OPEN':
    case 'PENDING_APPROVAL':
    default:
      return null;
  }
}
