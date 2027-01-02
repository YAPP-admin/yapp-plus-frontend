/** 명시적 모아보기 시연에서만 팀 세션 일정을 합성합니다. */
import type { SessionFixtures } from './session-fixtures';

export function applyTeamGalleryPreview(
  fixtures: SessionFixtures,
  enabled: boolean,
): SessionFixtures {
  const current = fixtures.currentWeekFixture.session;

  if (!enabled || !current) {
    return fixtures;
  }

  const teamVenue = {
    location: null,
    roadAddress: null,
    latitude: null,
    longitude: null,
    detailAddress: null,
  };

  return {
    currentWeekFixture: {
      ...fixtures.currentWeekFixture,
      session: {
        ...current,
        ...teamVenue,
        sessionId: 701,
        name: '팀 세션',
        type: 'TEAM',
        canSubmitTeamPhoto: false,
      },
    },
    scheduleFixture: {
      ...fixtures.scheduleFixture,
      sessions: fixtures.scheduleFixture.sessions.map((session) =>
        session.sessionId === current.sessionId
          ? { ...session, ...teamVenue, sessionId: 701, name: '팀 세션', type: 'TEAM' }
          : session,
      ),
    },
  };
}
