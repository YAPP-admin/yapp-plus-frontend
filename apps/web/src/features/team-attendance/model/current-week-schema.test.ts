/** 현재 세션의 공용 검증과 Query 연결을 실제 응답 경계에서 검증한다. */
import { QueryClient } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { expect, it, vi } from 'vitest';
import { apiBaseUrl, server } from '../../../mocks/server';
import { currentWeekFixture } from '../../../mocks/session-handlers';
import { currentWeekSchema } from './current-week-schema';
import { currentWeekQueryOptions } from './current-week-query';

const options = currentWeekQueryOptions({
  baseUrl: apiBaseUrl,
  retry: 0,
});

it('생성 queryOptions로 목업의 주간 응답을 변환 없이 받는다', async () => {
  const scheduleRequest = vi.fn<() => void>();
  server.use(
    http.get(`${apiBaseUrl}/api/generations/current/sessions`, () => {
      scheduleRequest();

      return HttpResponse.error();
    }),
  );
  expect(await new QueryClient().fetchQuery(options)).toEqual(currentWeekFixture);
  expect(scheduleRequest).not.toHaveBeenCalled();
});

it('null 세션과 장소를 그대로 유지한다', async () => {
  expect(
    currentWeekSchema.parse({
      ...currentWeekFixture,
      session: { ...currentWeekFixture.session, location: null },
    }).session?.location,
  ).toBeNull();
  server.use(
    http.get(`${apiBaseUrl}/api/sessions/current-week`, () =>
      HttpResponse.json({ ...currentWeekFixture, session: null }),
    ),
  );
  expect(await new QueryClient().fetchQuery(options)).toMatchObject({ session: null });
});

it.each([
  { session: { ...currentWeekFixture.session, canSubmitTeamPhoto: undefined } },
  { session: { ...currentWeekFixture.session, canSubmitTeamPhoto: 'true' } },
  { session: { ...currentWeekFixture.session, sessionId: 0 } },
  { weekStartDate: '2026-02-30' },
  { session: { ...currentWeekFixture.session, startTime: '12:99' } },
  { session: { ...currentWeekFixture.session, endTime: '12:99' } },
  { session: { ...currentWeekFixture.session, type: 'UNKNOWN' } },
  { session: { ...currentWeekFixture.session, sessionId: '42' } },
  { session: { ...currentWeekFixture.session, sessionId: Number.MAX_SAFE_INTEGER + 1 } },
])('잘못된 주간 응답 %j를 Zod로 거부한다', async (change) => {
  const response = { ...currentWeekFixture, ...change };
  expect(currentWeekSchema.safeParse(response).success).toBe(false);
  server.use(
    http.get(`${apiBaseUrl}/api/sessions/current-week`, () => HttpResponse.json(response)),
  );
  const client = new QueryClient();
  await expect(client.fetchQuery(options)).rejects.toMatchObject({ name: 'ZodError' });
  expect(client.getQueryData(options.queryKey)).toBeUndefined();
});

it('서버가 선택한 주간 밖 세션을 허용하고 ID를 number로 유지한다', () => {
  const parsed = currentWeekSchema.parse({
    ...currentWeekFixture,
    session: { ...currentWeekFixture.session, date: '2026-11-08', endDate: '2026-11-08' },
  });
  expect(parsed.session?.date).toBe('2026-11-08');
  expect(parsed.session?.sessionId).toBe(currentWeekFixture.session.sessionId);
});

it.each(['ABSENT', 'REJECTED'] as const)(
  '새 TEAM 상태 %s와 제출 권한을 수용한다',
  (attendanceStatus) => {
    const response = {
      ...currentWeekFixture,
      session: {
        ...currentWeekFixture.session,
        type: 'TEAM',
        attendanceStatus,
        canSubmitTeamPhoto: attendanceStatus === 'REJECTED',
      },
    };
    const parsed = currentWeekSchema.parse(response);
    expect(parsed.session).toMatchObject({
      type: 'TEAM',
      attendanceStatus,
      canSubmitTeamPhoto: attendanceStatus === 'REJECTED',
    });
  },
);
