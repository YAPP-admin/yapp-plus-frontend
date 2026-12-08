/** 실제 생성 SDK 오류에서 API 식별·그룹화·기존 오류 계약을 검증합니다. */
import { ApiError } from '@yapp-plus/api';
import { find5, find7, renew } from '@yapp-plus/api/generated';
import { http, HttpResponse } from 'msw';
import { afterAll, expect, it } from 'vitest';
import { z } from 'zod';
import { apiBaseUrl, server } from '@/mocks/server';
import { getApiDiagnostic, installApiDiagnostics } from './api-errors';
import { createWebEventFilter } from './policy';

const uninstall = installApiDiagnostics();
afterAll(uninstall);
const filter = createWebEventFilter({
  environment: 'development',
  release: 'test',
  pathname: () => '/schedule',
  online: () => true,
});

it('200 응답의 검증 오류는 필드와 API만 남기고 배열 위치가 달라도 같은 이슈로 묶는다', async () => {
  const schema = z.object({ sessions: z.array(z.object({ endTime: z.string() })) });
  const fingerprints = [];
  for (const index of [0, 1]) {
    server.use(
      http.get(`${apiBaseUrl}/api/generations/current/sessions`, () =>
        HttpResponse.json({
          sessions: [
            ...Array.from({ length: index }, () => ({ endTime: '10:00' })),
            { endTime: null },
          ],
          secret: 'private-response',
        }),
      ),
    );
    const result = await find7({
      responseValidator: (value) => schema.parseAsync(value),
      throwOnError: false,
    });
    expect(result.error).toBeInstanceOf(z.ZodError);
    expect(getApiDiagnostic(result.error)).toEqual({
      kind: 'response_validation',
      method: 'GET',
      endpoint: '/api/generations/current/sessions',
      status: 200,
      issueCount: 1,
      issues: [`invalid_type: sessions.${index}.endTime`],
    });
    const event = filter(
      { type: undefined, exception: { values: [{ type: 'ZodError', value: 'private-response' }] } },
      { originalException: result.error },
    );
    expect(event?.tags).toMatchObject({ error_kind: 'response_validation', http_status: 200 });
    expect(JSON.stringify(event)).not.toContain('private-response');
    fingerprints.push(event?.fingerprint);
  }
  expect(fingerprints[0]).toEqual(fingerprints[1]);
});

it('HTTP 오류는 원본 상태·본문을 보존하고 동적 ID를 경로 템플릿으로 묶는다', async () => {
  server.use(
    http.get(`${apiBaseUrl}/api/sessions/:sessionId/team-members`, () =>
      HttpResponse.json({ secret: 'private-body' }, { status: 500 }),
    ),
  );
  const fingerprints = [];
  for (const sessionId of [123, 456]) {
    const result = await find5({ path: { sessionId }, throwOnError: false, retry: 0 });
    expect(result.error).toBeInstanceOf(ApiError);
    expect(result.error).toMatchObject({ status: 500, body: { secret: 'private-body' } });
    const event = filter({ type: undefined }, { originalException: result.error });
    expect(event?.contexts?.api).toEqual({
      kind: 'http',
      method: 'GET',
      endpoint: '/api/sessions/{sessionId}/team-members',
      status: 500,
    });
    expect(JSON.stringify(event)).not.toContain('private-body');
    fingerprints.push(event?.fingerprint);
  }
  expect(fingerprints[0]).toEqual(fingerprints[1]);
});

it('401 인증 오류와 취소는 수집하지 않고 일반 변환 오류의 객체도 교체하지 않는다', async () => {
  server.use(
    http.post(`${apiBaseUrl}/api/auth/session-renewals`, () =>
      HttpResponse.json({}, { status: 401 }),
    ),
  );
  const result = await renew({
    body: { refreshToken: 'private-token' },
    throwOnError: false,
    retry: 0,
  });
  expect(result.error).toBeInstanceOf(ApiError);
  expect(result.error).toHaveProperty('status', 401);
  expect(filter({ type: undefined }, { originalException: result.error })).toBeNull();
  const error = new TypeError('변환 실패');
  await expect(
    find7({ throwOnError: true, responseTransformer: () => Promise.reject(error) }),
  ).rejects.toBe(error);
  expect(filter({ type: undefined }, { originalException: error })?.fingerprint?.[0]).toBe(
    '{{ default }}',
  );
  const controller = new AbortController();
  controller.abort();
  const cancelled = await find7({ signal: controller.signal, throwOnError: false });
  expect(filter({ type: undefined }, { originalException: cancelled.error })).toBeNull();
});

it('네트워크 오류에는 상태를 만들지 않고 API 밖 검증에는 요청 정보를 붙이지 않는다', async () => {
  server.use(
    http.get(`${apiBaseUrl}/api/generations/current/sessions`, () => HttpResponse.error()),
  );
  const result = await find7({ throwOnError: false, retry: 0 });
  expect(getApiDiagnostic(result.error)).toMatchObject({
    kind: 'request',
    endpoint: '/api/generations/current/sessions',
  });
  expect(getApiDiagnostic(result.error)?.status).toBeUndefined();
  expect(getApiDiagnostic(z.string().safeParse(null).error)).toBeUndefined();
});

it('응답 검증 오류가 많아도 최대 10개 필드만 기록한다', async () => {
  const schema = z.array(z.string());
  server.use(
    http.get(`${apiBaseUrl}/api/generations/current/sessions`, () =>
      HttpResponse.json(Array.from({ length: 12 }, () => null)),
    ),
  );
  const result = await find7({
    responseValidator: undefined,
    responseTransformer: (value) => schema.parseAsync(value),
    throwOnError: false,
  });
  expect(getApiDiagnostic(result.error)?.issueCount).toBe(12);
  expect(getApiDiagnostic(result.error)?.issues).toHaveLength(10);
});
