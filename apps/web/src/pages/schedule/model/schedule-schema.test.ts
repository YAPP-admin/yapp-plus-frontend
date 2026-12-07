import { QueryClient } from '@tanstack/react-query';
import { fakeCurrentGenerationSessionItemResponse } from '@yapp-plus/api/generated/faker';
import { http, HttpResponse } from 'msw';
import { afterEach, expect, it, vi } from 'vitest';
import { apiBaseUrl, server } from '../../../mocks/server';
import { scheduleFixture } from '../../../mocks/session-handlers';
import { scheduleSchema } from './schedule-schema';
import { scheduleQueryOptions } from './schedule-query';
import { getScheduleTiming } from './schedule-timing';
import { getStaticSchedule } from '@/features/static-content';

afterEach(() => vi.unstubAllEnvs());

const session = {
  ...fakeCurrentGenerationSessionItemResponse(),
  date: '2026-11-07',
  startTime: '13:30',
  endTime: '18:00',
};
const options = {
  ...scheduleQueryOptions({
    baseUrl: apiBaseUrl,
    kyOptions: { throwHttpErrors: false },
  }),
  retry: 0,
};

it('생성 queryOptions로 서버 순서와 null 장소를 그대로 받는다', async () => {
  const response = {
    ...scheduleFixture,
    sessions: [
      { ...session, sessionId: 2, location: null },
      { ...session, sessionId: 1 },
    ],
  };
  server.use(
    http.get(`${apiBaseUrl}/api/generations/current/sessions`, () => HttpResponse.json(response)),
  );
  expect(await new QueryClient().fetchQuery(options)).toEqual(response);
});

it('faker 응답과 빈 목록이 생성 스키마의 추가 검증을 통과한다', () => {
  expect(scheduleSchema.safeParse(scheduleFixture).success).toBe(true);
  expect(scheduleSchema.parse({ ...scheduleFixture, sessions: [] }).sessions).toEqual([]);
});

it.each([
  { date: '2026-02-29' },
  { startTime: '25:00' },
  { endTime: '25:00' },
  { startDate: 'invalid' },
  { sessionId: Number.MAX_SAFE_INTEGER + 1 },
  { type: 'UNKNOWN' },
])('잘못된 일정 %j를 Zod로 거부한다', async (change) => {
  const response = { ...scheduleFixture, sessions: [{ ...session, ...change }] };
  expect(scheduleSchema.safeParse(response).success).toBe(false);
  server.use(
    http.get(`${apiBaseUrl}/api/generations/current/sessions`, () => HttpResponse.json(response)),
  );
  const client = new QueryClient();
  await expect(client.fetchQuery(options)).rejects.toMatchObject({
    name: 'ZodError',
  });
  expect(client.getQueryData(options.queryKey)).toBeUndefined();
});

it('두 번째 일정의 시간 역전을 허용하고 startDate를 실제 Query 결과에 반영한다', async () => {
  const response = {
    ...scheduleFixture,
    sessions: [
      session,
      {
        ...session,
        sessionId: 222,
        date: undefined,
        startDate: '2026-11-21',
        startTime: '14:30',
        endTime: '10:00',
      },
    ],
  };
  server.use(
    http.get(`${apiBaseUrl}/api/generations/current/sessions`, () => HttpResponse.json(response)),
  );
  const client = new QueryClient();
  const data = await client.fetchQuery(options);
  expect(data.sessions[1]).toMatchObject({ sessionId: 222, date: '2026-11-21' });
  expect(client.getQueryData(options.queryKey)).toEqual(data);
  const overnight = data.sessions[1];
  if (!overnight) {
    throw new Error('두 번째 일정이 필요합니다.');
  }
  expect(getScheduleTiming(overnight)).toEqual({
    endsNextDay: true,
    endDate: '2026-11-22',
    endsAt: Date.parse('2026-11-22T10:00:00+09:00'),
  });
});

it.each([
  [{ startDate: '2026-11-21' }, '2026-11-21'],
  [{ startDate: null }, session.date],
  [{ startDate: undefined }, session.date],
] as const)('시작 날짜의 nullish 우선순위를 적용한다: %j', (change, date) => {
  const data = scheduleSchema.parse({ ...scheduleFixture, sessions: [{ ...session, ...change }] });
  expect(data.sessions[0]?.date).toBe(date);
});

it.each([
  ['2026-11-21', '14:30', '10:00', '2026-11-22', true],
  ['2026-01-31', '23:59:59', '00:00', '2026-02-01', true],
  ['2026-12-31', '23:00', '01:00', '2027-01-01', true],
  ['2028-02-28', '23:00', '01:00', '2028-02-29', true],
  ['2028-02-29', '23:00', '01:00', '2028-03-01', true],
  ['2026-11-21', '14:30', '14:30:00', '2026-11-21', false],
  ['2026-11-21', '14:30:01', '14:30', '2026-11-22', true],
] as const)(
  'KST 날짜 경계를 계산한다: %s %s → %s',
  (date, startTime, endTime, endDate, endsNextDay) => {
    expect(getScheduleTiming({ date, startTime, endTime })).toEqual({
      endDate,
      endsNextDay,
      endsAt: Date.parse(`${endDate}T${endTime}+09:00`),
    });
  },
);

it('정적 콘텐츠도 동일한 정규화 결과를 반환한다', async () => {
  vi.stubEnv('VITE_STATIC_CONTENT', 'true');
  expect(await new QueryClient().fetchQuery(scheduleQueryOptions())).toEqual(
    scheduleSchema.parse(await getStaticSchedule()),
  );
});

it('재조회 오류는 기존 데이터를 지우지 않는다', async () => {
  const client = new QueryClient();
  await client.fetchQuery(options);
  server.use(
    http.get(`${apiBaseUrl}/api/generations/current/sessions`, () =>
      HttpResponse.json({ code: 'FAILED' }, { status: 500 }),
    ),
  );
  await expect(client.fetchQuery(options)).rejects.toMatchObject({
    status: 500,
    body: { code: 'FAILED' },
  });
  expect(client.getQueryData(options.queryKey)).toEqual(scheduleFixture);
});
