/** 홈 노출 시점의 세션 상태와 한국 날짜 변환을 화면 구독과 독립적으로 검증합니다. */
import { expect, it } from 'vitest';
import { currentWeekFixture } from '@/mocks/session-handlers';
import { createHomeViewedEvent } from './use-home-exposure';

const SESSION = { ...currentWeekFixture.session, date: '2026-11-07' };

it('세션이 없는 주에는 상태만 기록한다', () => {
  expect(createHomeViewedEvent(null, 0)).toStrictEqual({
    name: 'home_viewed',
    properties: { session_state: 'NO_SESSION' },
  });
});

it.each([
  ['2026-11-06T23:59:59+09:00', 1],
  ['2026-11-07T00:00:00+09:00', 0],
  ['2026-11-08T00:00:00+09:00', -1],
] as const)('정규 세션은 한국 시각 %s에 날짜 차이 %i일을 기록한다', (now, days) => {
  expect(createHomeViewedEvent(SESSION, Date.parse(now))).toStrictEqual({
    name: 'home_viewed',
    properties: { session_state: 'AVAILABLE', session_type: 'REGULAR', days_to_session: days },
  });
});

it('팀 세션의 날짜를 해석할 수 없으면 상태와 유형을 유지한다', () => {
  const session = {
    ...SESSION,
    type: 'TEAM',
    attendanceStatus: 'PENDING_APPROVAL',
    date: '2026-11-31',
  } as const;
  expect(createHomeViewedEvent(session, 0)).toStrictEqual({
    name: 'home_viewed',
    properties: { session_state: 'PENDING_APPROVAL', session_type: 'TEAM' },
  });
});
