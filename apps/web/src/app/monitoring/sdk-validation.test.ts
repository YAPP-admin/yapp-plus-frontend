/** 생성 SDK의 응답 검증과 요청 전송을 확인합니다. */
import { find3 } from '@yapp-plus/api/generated';
import { http, HttpResponse } from 'msw';
import { afterAll, expect, it, vi } from 'vitest';
import { ZodError } from 'zod';
import { apiBaseUrl, server } from '@/mocks/server';
import { getApiDiagnostic, installApiDiagnostics } from './api-errors';

const uninstall = installApiDiagnostics();
afterAll(uninstall);

it('SDK는 요청을 자동 검증하지 않고 서버로 전달한다', async () => {
  const { create2 } = await import('@yapp-plus/api/generated');
  const send = vi.fn<() => Response>(() => new HttpResponse(null, { status: 400 }));
  server.use(http.post(`${apiBaseUrl}/api/admin/notifications`, send));
  const body = { content: '안내', targetRole: 'ALL_USERS' as const, position: 'ALL' as const };
  Reflect.deleteProperty(body, 'content');
  const result = await create2({
    body,
    headers: { 'Idempotency-Key': 'test-key' },
    throwOnError: false,
  });
  expect(send).toHaveBeenCalledOnce();
  expect(result.response?.status).toBe(400);
});

it('추가 응답 필드는 허용하고 필수 필드 누락은 응답 검증 오류로 구분한다', async () => {
  const profile = {
    userId: 1,
    name: '회원',
    membershipStatus: 'PLAYER',
    generationId: 1,
    generationNumber: 1,
    position: 'WEB',
    team: null,
    newField: '추가 필드',
  };
  server.use(http.get(`${apiBaseUrl}/api/users/me`, () => HttpResponse.json(profile)));
  const valid = await find3({ throwOnError: false });
  expect(valid.data).toMatchObject({ name: '회원', newField: '추가 필드' });
  server.use(
    http.get(`${apiBaseUrl}/api/users/me`, () =>
      HttpResponse.json({ ...profile, team: undefined }),
    ),
  );
  const invalid = await find3({ throwOnError: false });
  expect(invalid.error).toBeInstanceOf(ZodError);
  expect(getApiDiagnostic(invalid.error)).toMatchObject({
    kind: 'response_validation',
    method: 'GET',
    status: 200,
  });
});

it('명세에 있는 헤더를 보낸 요청은 전송한다', async () => {
  const { create2 } = await import('@yapp-plus/api/generated');
  let receivedKey: string | null = null;
  const send = vi.fn<({ request }: { request: Request }) => Response>(({ request }) => {
    receivedKey = request.headers.get('Idempotency-Key');

    return HttpResponse.json({ id: 1, status: 'QUEUED', scheduledAt: null }, { status: 202 });
  });
  server.use(http.post(`${apiBaseUrl}/api/admin/notifications`, send));
  const result = await create2({
    body: { content: '안내', targetRole: 'ALL_USERS', position: 'ALL' },
    headers: { 'Idempotency-Key': 'test-key' },
    throwOnError: false,
  });
  expect(result.error).toBeUndefined();
  expect(send).toHaveBeenCalledOnce();
  expect(receivedKey).toBe('test-key');
});

it('헤더가 빠진 요청은 서버로 전달되어 서버가 거부한다', async () => {
  const { create2 } = await import('@yapp-plus/api/generated');
  const send = vi.fn<() => Response>(() => new HttpResponse(null, { status: 400 }));
  server.use(http.post(`${apiBaseUrl}/api/admin/notifications`, send));
  const headers = { 'Idempotency-Key': 'test-key' };
  Reflect.deleteProperty(headers, 'Idempotency-Key');
  const result = await create2({
    body: { content: '안내', targetRole: 'ALL_USERS', position: 'ALL' },
    headers,
    throwOnError: false,
  });
  expect(result.response?.status).toBe(400);
  expect(send).toHaveBeenCalledOnce();
});
