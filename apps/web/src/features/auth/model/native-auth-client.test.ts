import {
  detail4,
  detail4Options,
  find6,
  find9,
  find6Options,
  find9Options,
} from '@yapp-plus/api/generated';
import type { AuthResult, AuthSession } from '@yapp-plus/app-bridge';
import { http, HttpResponse } from 'msw';
import { beforeEach, expect, it, vi } from 'vitest';
import { apiBaseUrl, server } from '../../../mocks/server';
import { isCancelledError, QueryClient } from '@tanstack/react-query';
import { nativeAuthClientOptions } from './native-auth-client';
import {
  applyAuthResult,
  beginAuthOperation,
  handleQueryAuthenticationError,
  nativeSessionQueryKey,
} from './operations';
import { createAppQueryClient } from '@/app/providers';
import { QuerySessionUnauthorizedError } from './auth-error';
import { refreshNativeSession } from './native-auth';

vi.mock('./native-auth', () => ({ refreshNativeSession: vi.fn<typeof refreshNativeSession>() }));
const session: AuthSession = {
  userId: 1,
  sessionId: 'test-session',
  tokenVersion: 1,
  accessToken: 'test-old',
  expiresAt: 9999999999,
};
const validPayload = {
  weekStartDate: '2026-01-04',
  weekEndDate: '2026-01-10',
  session: null,
  generationId: 1,
  generationNumber: 1,
  sessions: [],
  postId: 2,
  type: 'SESSION',
  title: '공지',
  contentMarkdown: '본문',
  createdDate: '2026-01-01',
  assignment: null,
  images: [],
  readCount: 0,
  read: false,
};
let controller: AbortController;
beforeEach(() => {
  vi.resetAllMocks();
  controller = new AbortController();
});

it.each([find6, find9])(
  '401에서 native 갱신 후 원래 SDK 조회만 한 번 재시도한다',
  async (request) => {
    const tokens: (string | null)[] = [];
    server.use(
      http.get(`${apiBaseUrl}/api/*`, ({ request: req }) => {
        tokens.push(req.headers.get('Authorization'));

        return tokens.length === 1
          ? new HttpResponse(null, { status: 401 })
          : HttpResponse.json({ ...validPayload, ok: true });
      }),
    );
    vi.mocked(refreshNativeSession).mockResolvedValue({
      status: 'SIGNED_IN',
      reviewTransition: 'NONE',
      session: { ...session, tokenVersion: 2, accessToken: 'test-new' },
    });
    await expect(
      request({
        ...nativeAuthClientOptions(session),
        signal: controller.signal,
        throwOnError: true,
      }),
    ).resolves.toMatchObject({ data: { ok: true } });
    expect(tokens).toEqual(['Bearer test-old', 'Bearer test-new']);
    expect(refreshNativeSession).toHaveBeenCalledExactlyOnceWith({
      sessionId: session.sessionId,
      tokenVersion: 1,
    });
  },
);

it('공지 상세 GET도 401 갱신 후 새 토큰으로 한 번 재시도한다', async () => {
  const tokens: (string | null)[] = [];
  server.use(
    http.get(`${apiBaseUrl}/api/posts/2`, ({ request }) => {
      tokens.push(request.headers.get('Authorization'));

      return tokens.length === 1
        ? new HttpResponse(null, { status: 401 })
        : HttpResponse.json({ ...validPayload, postId: 2 });
    }),
  );
  vi.mocked(refreshNativeSession).mockResolvedValue({
    status: 'SIGNED_IN',
    reviewTransition: 'NONE',
    session: { ...session, tokenVersion: 2, accessToken: 'test-new' },
  });

  await expect(
    detail4({
      ...nativeAuthClientOptions(session),
      path: { postId: 2 },
      signal: controller.signal,
      throwOnError: true,
    }),
  ).resolves.toMatchObject({ data: { postId: 2 } });
  expect(tokens).toEqual(['Bearer test-old', 'Bearer test-new']);
});

it.each([401, 403, 500])('HTTP %i에서 재시도 상한을 지킨다', async (status) => {
  let count = 0;
  server.use(
    http.get(`${apiBaseUrl}/api/*`, () => {
      count += 1;

      return HttpResponse.json({ status }, { status });
    }),
  );
  vi.mocked(refreshNativeSession).mockResolvedValue({
    status: 'SIGNED_IN',
    reviewTransition: 'NONE',
    session: { ...session, tokenVersion: 2 },
  });
  await expect(
    find6({ ...nativeAuthClientOptions(session), signal: controller.signal, throwOnError: true }),
  ).rejects.toMatchObject({
    status,
  });
  expect(count).toBe(status === 401 ? 2 : 1);
  expect(refreshNativeSession).toHaveBeenCalledTimes(status === 401 ? 1 : 0);
});

it.each(['account', 'cancel', 'older', 'signed-out', 'unavailable'] as const)(
  '%s 갱신 결과를 재전송하지 않는다',
  async (scenario) => {
    let count = 0;
    server.use(
      http.get(`${apiBaseUrl}/api/*`, () => {
        count += 1;

        return HttpResponse.json({ status: 401 }, { status: 401 });
      }),
    );
    vi.mocked(refreshNativeSession).mockImplementation(() => {
      if (scenario === 'cancel') {
        controller.abort();
      }

      if (scenario === 'signed-out') {
        return Promise.resolve({ status: 'SIGNED_OUT' });
      }

      if (scenario === 'unavailable') {
        return Promise.resolve(undefined);
      }

      return Promise.resolve({
        status: 'SIGNED_IN',
        reviewTransition: 'NONE',
        session: {
          ...session,
          sessionId: scenario === 'account' ? 'other' : session.sessionId,
          tokenVersion: scenario === 'older' ? 0 : 2,
        },
      });
    });
    await expect(
      find6({ ...nativeAuthClientOptions(session), signal: controller.signal, throwOnError: true }),
    ).rejects.toMatchObject(scenario === 'cancel' ? { name: 'AbortError' } : { status: 401 });
    expect(count).toBe(1);
  },
);

it('갱신 뒤에도 401이면 현재 세션을 재인증 필요로 전환한다', async () => {
  server.use(
    http.get(`${apiBaseUrl}/api/*`, () => HttpResponse.json({ status: 401 }, { status: 401 })),
  );
  vi.mocked(refreshNativeSession).mockResolvedValue({
    status: 'SIGNED_IN',
    reviewTransition: 'NONE',
    session: { ...session, tokenVersion: 2, accessToken: 'test-new' },
  });
  const client = createAppQueryClient();
  const operation = beginAuthOperation(client, 'authenticate');
  applyAuthResult(client, operation, 'authenticate', {
    status: 'SIGNED_IN',
    reviewTransition: 'NONE',
    session,
  });

  const error = await client
    .fetchQuery(find6Options(nativeAuthClientOptions(session, client)))
    .catch((caught: unknown) => caught);
  expect(error).toMatchObject({ status: 401 });
  expect(client.getQueryData(nativeSessionQueryKey)).toEqual({
    status: 'ERROR',
    code: 'AUTH_REQUIRED',
    retryable: false,
  });
});

it('브리지의 AUTH_REQUIRED 갱신 결과도 재인증 필요로 전환한다', async () => {
  let calls = 0;
  server.use(
    http.get(`${apiBaseUrl}/api/*`, () => {
      calls += 1;

      return HttpResponse.json({ status: 401 }, { status: 401 });
    }),
  );
  vi.mocked(refreshNativeSession).mockResolvedValue({
    status: 'ERROR',
    code: 'AUTH_REQUIRED',
    retryable: false,
  });
  const client = createAppQueryClient();
  const operation = beginAuthOperation(client, 'authenticate');
  applyAuthResult(client, operation, 'authenticate', {
    status: 'SIGNED_IN',
    reviewTransition: 'NONE',
    session,
  });

  await expect(
    client.fetchQuery(find6Options(nativeAuthClientOptions(session, client))),
  ).rejects.toMatchObject({ status: 401 });
  expect(calls).toBe(1);
  expect(client.getQueryData(nativeSessionQueryKey)).toEqual({
    status: 'ERROR',
    code: 'AUTH_REQUIRED',
    retryable: false,
  });
});

it('캐시가 있는 조회에서 브리지 갱신 결과가 없으면 전역에서 재인증 필요로 전환한다', async () => {
  const client = createAppQueryClient();
  applyAuthResult(client, beginAuthOperation(client, 'authenticate'), 'authenticate', {
    status: 'SIGNED_IN',
    reviewTransition: 'NONE',
    session,
  });
  vi.mocked(refreshNativeSession).mockResolvedValue(undefined);
  const request = vi.fn<() => Response>(() => HttpResponse.json({ status: 401 }, { status: 401 }));
  server.use(http.get(`${apiBaseUrl}/api/posts/2`, request));
  const options = detail4Options({
    ...nativeAuthClientOptions(session, client),
    path: { postId: 2 },
  });
  client.setQueryData(options.queryKey, { ...validPayload, type: 'SESSION' }, { updatedAt: 1 });

  await expect(client.fetchQuery(options)).rejects.toBeInstanceOf(QuerySessionUnauthorizedError);
  expect(client.getQueryData(nativeSessionQueryKey)).toMatchObject({ code: 'AUTH_REQUIRED' });
  expect(request).toHaveBeenCalledTimes(1);
  client.clear();
});

it('이미 취소된 조회는 HTTP 요청이나 갱신을 시작하지 않는다', async () => {
  controller.abort();
  await expect(
    find6({ ...nativeAuthClientOptions(session), signal: controller.signal, throwOnError: true }),
  ).rejects.toMatchObject({
    name: 'AbortError',
  });
  expect(refreshNativeSession).not.toHaveBeenCalled();
});

it('생성 queryOptions가 401 갱신 후 응답을 성공 데이터로 저장한다', async () => {
  let count = 0;
  server.use(
    http.get(`${apiBaseUrl}/api/*`, () =>
      ++count === 1
        ? HttpResponse.json({ status: 401 }, { status: 401 })
        : HttpResponse.json(validPayload),
    ),
  );
  vi.mocked(refreshNativeSession).mockResolvedValue({
    status: 'SIGNED_IN',
    reviewTransition: 'NONE',
    session: { ...session, tokenVersion: 2 },
  });
  const queryClient = new QueryClient();
  await expect(
    queryClient.fetchQuery({ ...find6Options(nativeAuthClientOptions(session)), retry: false }),
  ).resolves.toMatchObject({ session: null });
  expect(count).toBe(2);
});

it('네트워크 오류는 자동 재시도하거나 native 갱신하지 않는다', async () => {
  let count = 0;
  server.use(
    http.get(`${apiBaseUrl}/api/*`, () => {
      count += 1;

      return HttpResponse.error();
    }),
  );
  await expect(
    find6({ ...nativeAuthClientOptions(session), throwOnError: true }),
  ).rejects.toBeInstanceOf(Error);
  expect(count).toBe(1);
  expect(refreshNativeSession).not.toHaveBeenCalled();
});

const sessionQueries = [
  {
    name: '홈',
    options: find6Options,
    fetch: (client: QueryClient, auth: AuthSession) =>
      client.fetchQuery(find6Options(nativeAuthClientOptions(auth))),
  },
  {
    name: '일정',
    options: find9Options,
    fetch: (client: QueryClient, auth: AuthSession) =>
      client.fetchQuery(find9Options(nativeAuthClientOptions(auth))),
  },
  {
    name: '공지 상세',
    options: (config: Parameters<typeof find6Options>[0]) =>
      detail4Options({ ...config, path: { postId: 2 } }),
    fetch: (client: QueryClient, auth: AuthSession) =>
      client.fetchQuery(detail4Options({ ...nativeAuthClientOptions(auth), path: { postId: 2 } })),
  },
];

// 인증 전환에서 clear를 호출한다는 전제의 조회 계약이며, 실제 mutation 연결 검증은 별도다.
it.each(sessionQueries)(
  '$name: 캐시 초기화 이후 이전 계정의 갱신 결과로 재요청하거나 새 계정 캐시를 덮어쓰지 않는다',
  async ({ options, fetch }) => {
    let startRefresh: () => void = vi.fn<() => void>();
    const refreshStarted = new Promise<void>((resolve) => {
      startRefresh = resolve;
    });
    let finishRefresh: (result: AuthResult) => void = vi.fn<(result: AuthResult) => void>();
    const refreshResult = new Promise<AuthResult>((resolve) => {
      finishRefresh = resolve;
    });
    const tokens: (string | null)[] = [];
    server.use(
      http.get(`${apiBaseUrl}/api/*`, ({ request }) => {
        const token = request.headers.get('Authorization');
        tokens.push(token);

        return token === 'Bearer test-old'
          ? new HttpResponse(null, { status: 401 })
          : HttpResponse.json({ ...validPayload, account: 'new' });
      }),
    );
    vi.mocked(refreshNativeSession).mockImplementation(() => {
      startRefresh();

      return refreshResult;
    });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const previous = fetch(client, session).catch((error: unknown) => error);
    await refreshStarted;
    client.clear();
    expect(isCancelledError(await previous)).toBe(true);

    const nextSession = {
      ...session,
      userId: 2,
      sessionId: 'new-session',
      accessToken: 'test-account-new',
    };
    const nextOptions = options(nativeAuthClientOptions(nextSession));
    await expect(fetch(client, nextSession)).resolves.toMatchObject({ account: 'new' });
    finishRefresh({
      status: 'SIGNED_IN',
      reviewTransition: 'NONE',
      session: { ...session, tokenVersion: 2, accessToken: 'test-refreshed-old' },
    });
    await refreshResult;
    expect(tokens).toEqual(['Bearer test-old', 'Bearer test-account-new']);
    expect(client.getQueryData(nextOptions.queryKey)).toMatchObject({ account: 'new' });
    expect(refreshNativeSession).toHaveBeenCalledTimes(1);
    client.clear();
  },
);

it.each(sessionQueries)(
  '$name: 같은 세션의 새 토큰 옵션은 캐시를 유지하고 다음 조회부터 새 토큰을 사용한다',
  async ({ options, fetch }) => {
    const tokens: (string | null)[] = [];
    server.use(
      http.get(`${apiBaseUrl}/api/*`, ({ request }) => {
        tokens.push(request.headers.get('Authorization'));

        return HttpResponse.json({ ...validPayload, revision: tokens.length });
      }),
    );
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const initial = options(nativeAuthClientOptions(session));
    await fetch(client, session);
    const nextSession = { ...session, tokenVersion: 2, accessToken: 'test-new' };
    const renewed = options(nativeAuthClientOptions(nextSession));
    expect(renewed.queryKey).toEqual(initial.queryKey);
    expect(client.getQueryData(renewed.queryKey)).toMatchObject({ revision: 1 });
    await fetch(client, nextSession);
    expect(tokens).toEqual(['Bearer test-old', 'Bearer test-new']);
    expect(client.getQueryData(renewed.queryKey)).toMatchObject({ revision: 2 });
    expect(refreshNativeSession).not.toHaveBeenCalled();
    client.clear();
  },
);

it('병렬 성공 응답이 끼어도 갱신은 한 번이고 최종 401은 로그인으로 위임한다', async () => {
  const client = createAppQueryClient();
  applyAuthResult(client, beginAuthOperation(client, 'authenticate'), 'authenticate', {
    status: 'SIGNED_IN',
    reviewTransition: 'NONE',
    session,
  });
  vi.mocked(refreshNativeSession).mockResolvedValue({
    status: 'SIGNED_IN',
    reviewTransition: 'NONE',
    session: { ...session, tokenVersion: 2 },
  });
  const options = nativeAuthClientOptions(session, client);
  let calls = 0;
  server.use(
    http.get(`${apiBaseUrl}/api/posts/:postId`, async ({ params }) => {
      if (params.postId === '3') {
        return HttpResponse.json({ ...validPayload, postId: 3 });
      }

      if (++calls === 2) {
        await detail4({ ...options, path: { postId: 3 }, throwOnError: true });
      }

      return HttpResponse.json({ status: 401 }, { status: 401 });
    }),
  );
  await expect(
    client.fetchQuery(detail4Options({ ...options, path: { postId: 2 } })),
  ).rejects.toMatchObject({ status: 401 });
  expect(calls).toBe(2);
  expect(refreshNativeSession).toHaveBeenCalledTimes(1);
  expect(client.getQueryData(nativeSessionQueryKey)).toMatchObject({
    status: 'ERROR',
    code: 'AUTH_REQUIRED',
  });
});

it.each([{ userId: 2 }, { sessionId: 'new-session' }])(
  '이전 계정·세션의 최종 401은 현재 세션을 차단하지 않는다: %o',
  (changed) => {
    const client = createAppQueryClient();
    const current = {
      status: 'SIGNED_IN',
      reviewTransition: 'NONE',
      session: { ...session, ...changed },
    } satisfies AuthResult;
    client.setQueryData(nativeSessionQueryKey, current);
    expect(handleQueryAuthenticationError(client, new QuerySessionUnauthorizedError(session))).toBe(
      false,
    );
    expect(client.getQueryData(nativeSessionQueryKey)).toEqual(current);
    client.clear();
  },
);
