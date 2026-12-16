/** 코드 입력과 서버 제출 이벤트에 허용한 세션 속성만 남는지 검증합니다. */
import { expect, it } from 'vitest';
import { currentWeekFixture } from '@/mocks/session-handlers';
import {
  createAttendanceCodeOpenedEvent,
  createAttendanceSubmittedEvent,
  getAttendanceAnalyticsProperties,
} from './attendance-analytics';

const SESSION = {
  ...currentWeekFixture.session,
  sessionId: 42,
  date: '2026-11-07',
  startTime: '13:30:00',
  latitude: 0,
  longitude: 0,
};
const START = Date.parse('2026-11-07T13:30:00+09:00');

it.each([-5, 0, 1.5])('코드 입력 노출은 시작 시각과의 차이 %s분을 그대로 기록한다', (minutes) => {
  expect(createAttendanceCodeOpenedEvent(SESSION, START + minutes * 60_000)).toStrictEqual({
    name: 'attendance_code_opened',
    properties: { session_id: '42', minutes_from_start: minutes },
  });
});

it.each([
  null,
  { ...SESSION, sessionId: 43 },
  { ...SESSION, date: '2026-11-31' },
  { ...SESSION, startTime: '24:00' },
])('제출 대상의 시작 시각을 확인할 수 없으면 요청 ID만 사용한다 (%#)', (session) => {
  const properties = getAttendanceAnalyticsProperties(42, session, START);
  expect(createAttendanceSubmittedEvent(properties, 1, true)).toStrictEqual({
    name: 'attendance_submitted',
    properties: { session_id: '42', attempt_count: 1, is_success: true },
  });
});

it.each([
  [1, true],
  [2, false],
] as const)('제출 %i회차는 허용한 속성과 서버 결과만 기록한다', (attemptCount, isSuccess) => {
  const properties = {
    ...getAttendanceAnalyticsProperties(42, SESSION, START),
    code: '0123',
    latitude: 0,
    longitude: 0,
    error: '오류 원문',
  };
  expect(createAttendanceSubmittedEvent(properties, attemptCount, isSuccess)).toStrictEqual({
    name: 'attendance_submitted',
    properties: {
      session_id: '42',
      minutes_from_start: 0,
      attempt_count: attemptCount,
      is_success: isSuccess,
    },
  });
});
