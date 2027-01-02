/** 시연 입력이 명시된 경우에만 팀 세션과 사진 현황의 식별자를 맞춥니다. */
import { expect, it } from 'vitest';
import { createSessionFixtures } from './session-fixtures';
import { applyTeamGalleryPreview } from './team-attendance-gallery-preview';

it('일반 mock 일정을 보존하고 시연에서만 같은 주 팀 세션을 구성한다', () => {
  const original = createSessionFixtures(Date.parse('2026-11-04T03:00:00Z'));
  expect(applyTeamGalleryPreview(original, false)).toBe(original);
  const preview = applyTeamGalleryPreview(original, true);
  expect(preview.currentWeekFixture.session).toMatchObject({
    sessionId: 701,
    type: 'TEAM',
    date: preview.currentWeekFixture.weekEndDate,
  });
  expect(preview.scheduleFixture.sessions).toContainEqual(
    expect.objectContaining({
      sessionId: 701,
      type: 'TEAM',
      date: preview.currentWeekFixture.weekEndDate,
    }),
  );
  expect(original.currentWeekFixture.session.type).toBe('REGULAR');
  expect(original.scheduleFixture.sessions.every((session) => session.type === 'REGULAR')).toBe(
    true,
  );
});
