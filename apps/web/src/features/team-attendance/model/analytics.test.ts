/** 팀 인증 이벤트의 허용 속성과 정보가 없을 때 생략할 값을 검증한다. */
import { expect, it } from 'vitest';
import {
  createTeamCertStartedEvent,
  createTeamCertSubmittedEvent,
  createTeamCertUploadFailedEvent,
} from './analytics';

const SESSION = { sessionId: 42, date: '2026-11-07', startTime: '13:30:00' };
const START = Date.parse('2026-11-07T13:30:00+09:00');
const INPUT = {
  sessionId: 42,
  teamId: 7,
  taggedMemberCount: 2,
  teamSize: 5,
  session: SESSION,
  now: START,
};
const REQUIRED_PROPERTIES = {
  session_id: '42',
  team_id: '7',
  tagged_member_count: 2,
  team_size: 5,
};

it('선택 시작은 팀 ID가 있을 때만 문자열로 포함한다', () => {
  expect(createTeamCertStartedEvent(42)).toStrictEqual({
    name: 'team_cert_started',
    properties: { session_id: '42' },
  });
  expect(createTeamCertStartedEvent(42, 7)).toStrictEqual({
    name: 'team_cert_started',
    properties: { session_id: '42', team_id: '7' },
  });
});

it('실패한 사진의 크기를 아는 경우에만 십진 MB로 기록한다', () => {
  expect(createTeamCertUploadFailedEvent('too_large')).toStrictEqual({
    name: 'team_cert_upload_failed',
    properties: { error_type: 'too_large' },
  });
  expect(createTeamCertUploadFailedEvent('failed', 1_234_567)).toStrictEqual({
    name: 'team_cert_upload_failed',
    properties: { error_type: 'failed', file_size_mb: 1.234567 },
  });
});

it.each([
  [-5, true],
  [0, false],
  [1.5, true],
] as const)('시작 시각과의 차이 %s분과 재제출 여부만 추가한다', (minutes, isResubmission) => {
  const input = {
    ...INPUT,
    now: START + minutes * 60_000,
    isResubmission,
    selectedMembershipIds: [1, 2],
    filename: 'photo.jpg',
  };
  expect(createTeamCertSubmittedEvent(input)).toStrictEqual({
    name: 'team_cert_submitted',
    properties: {
      ...REQUIRED_PROPERTIES,
      minutes_from_start: minutes,
      is_resubmission: isResubmission,
    },
  });
});

it.each([null, { ...SESSION, sessionId: 43 }, { ...SESSION, startTime: '24:00' }])(
  '시작 시각과 이전 사진을 확인할 수 없으면 해당 속성을 생략한다 (%#)',
  (session) => {
    expect(createTeamCertSubmittedEvent({ ...INPUT, session })).toStrictEqual({
      name: 'team_cert_submitted',
      properties: REQUIRED_PROPERTIES,
    });
  },
);
