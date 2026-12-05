/** 본인 출결과 최신 사진을 조합하는 결과 정책을 네트워크·UI와 독립적으로 검증합니다. */
import { describe, expect, it } from 'vitest';
import {
  fakeCurrentWeekSessionDetailResponse,
  fakeUserTeamPhotoDetailResponse,
} from '@yapp-plus/api/generated/faker';
import type {
  CurrentWeekSessionDetailResponse,
  UserTeamPhotoResponse,
} from '@yapp-plus/api/generated';
import { koreanTimestamp } from '@/shared/lib/korean-date-time';
import { toTeamAttendanceResult } from './team-attendance-result';

const SESSION = {
  ...fakeCurrentWeekSessionDetailResponse(),
  attendanceStatus: 'REJECTED' as const,
  canSubmitTeamPhoto: true,
  sessionId: 101,
  type: 'TEAM' as const,
  date: '2026-11-26',
  endDate: '2026-11-26',
  startTime: '14:00',
  endTime: '18:00',
};
const PHOTO = {
  photo: {
    ...fakeUserTeamPhotoDetailResponse(),
    photoId: 203,
    status: 'REJECTED' as const,
    selectedMe: true,
    rejectionReason: null,
    imageUrl: null,
  },
};
const NOW = koreanTimestamp(SESSION.date, '15:00');

describe('본인 팀 세션 결과', () => {
  it.each<CurrentWeekSessionDetailResponse['attendanceStatus']>(['CHECKED_IN', 'ABSENT'])(
    '확정 출결 %s는 팀 반려보다 우선한다',
    (attendanceStatus) => {
      expect(toTeamAttendanceResult({ ...SESSION, attendanceStatus }, PHOTO, NOW)?.kind).toBe(
        attendanceStatus === 'ABSENT' ? 'ABSENT' : 'COMPLETED',
      );
    },
  );
  it.each(['AVAILABLE', 'NOT_OPEN', 'NOT_ELIGIBLE', 'PENDING_APPROVAL'] as const)(
    '개인 상태 %s에는 결과 모달을 표시하지 않는다',
    (attendanceStatus) => {
      expect(toTeamAttendanceResult({ ...SESSION, attendanceStatus }, PHOTO, NOW)).toBeNull();
    },
  );
  it.each<UserTeamPhotoResponse>([
    { photo: null },
    { photo: { ...PHOTO.photo, status: 'PENDING' } },
    { photo: { ...PHOTO.photo, status: 'APPROVED' } },
  ])('최신 사진 반려가 없으면 보류한다: %j', (photo) => {
    expect(toTeamAttendanceResult(SESSION, photo, NOW)).toBeNull();
  });
  it('사진 없음은 확정 출결의 null ID로 보존한다', () => {
    expect(
      toTeamAttendanceResult({ ...SESSION, attendanceStatus: 'ABSENT' }, { photo: null }, NOW),
    ).toMatchObject({ kind: 'ABSENT', photoId: null });
  });
  it('URL·사유가 없어도 사진 ID와 반려를 보존한다', () => {
    expect(toTeamAttendanceResult(SESSION, PHOTO, NOW)).toMatchObject({
      kind: 'REJECTED',
      photoId: 203,
      canSubmitTeamPhoto: true,
    });
  });
  it('마감 시각으로 서버의 제출 허용 값을 덮어쓰지 않는다', () => {
    expect(
      toTeamAttendanceResult(SESSION, PHOTO, koreanTimestamp(SESSION.date, SESSION.endTime)),
    ).toMatchObject({ canSubmitTeamPhoto: true });
  });
  it('서버가 제출 불가로 응답하면 재업로드를 허용하지 않는다', () => {
    expect(
      toTeamAttendanceResult({ ...SESSION, canSubmitTeamPhoto: false }, PHOTO, NOW),
    ).toMatchObject({ canSubmitTeamPhoto: false });
  });
  it('시작 전·정규 세션·세션 없음은 표시하지 않는다', () => {
    expect(
      toTeamAttendanceResult(SESSION, PHOTO, koreanTimestamp(SESSION.date, '13:40')),
    ).toBeNull();
    expect(toTeamAttendanceResult({ ...SESSION, type: 'REGULAR' }, PHOTO, NOW)).toBeNull();
    expect(toTeamAttendanceResult(null, PHOTO, NOW)).toBeNull();
    expect(
      toTeamAttendanceResult(SESSION, PHOTO, koreanTimestamp(SESSION.date, '14:00')),
    ).not.toBeNull();
  });
});

it('서버 반려 사유는 표시 모델에 포함하지 않는다', () => {
  const result = toTeamAttendanceResult(
    SESSION,
    { photo: { ...PHOTO.photo, rejectionReason: '서버의 별도 사유' } },
    NOW,
  );
  expect(result).not.toHaveProperty('reason');
});

it('참석자로 선택되지 않은 사진은 개인 반려로 안내하지 않는다', () => {
  expect(
    toTeamAttendanceResult(SESSION, { photo: { ...PHOTO.photo, selectedMe: false } }, NOW),
  ).toBeNull();
});
