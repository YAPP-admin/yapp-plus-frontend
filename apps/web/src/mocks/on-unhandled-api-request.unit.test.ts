/** API 모킹에서 미등록 요청의 차단과 예외 경계를 실제 Node 요청으로 검증합니다. */
import { createServer, type Server } from 'node:http';
import { onUnhandledApiRequest } from '@yapp-plus/api/mocks';
import { http, HttpResponse } from 'msw';
import { setupServer, type SetupServer } from 'msw/node';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

async function listenUpstream(receivedPaths: string[]) {
  const server = createServer((request, response) => {
    receivedPaths.push(request.url ?? '');
    response.writeHead(200);
    response.end('upstream');
  });
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();

  if (address === null || typeof address === 'string') {
    throw new Error('로컬 테스트 서버의 주소를 확인할 수 없습니다.');
  }

  return { server, origin: `http://127.0.0.1:${address.port}` };
}

async function closeUpstream(server: Server) {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
}

describe('MSW의 미등록 요청 처리', () => {
  let upstream: Server;
  let otherUpstream: Server;
  let mockServer: SetupServer;
  let origin: string;
  let otherOrigin: string;
  const receivedPaths: string[] = [];

  beforeAll(async () => {
    const primary = await listenUpstream(receivedPaths);
    const other = await listenUpstream(receivedPaths);
    upstream = primary.server;
    origin = primary.origin;
    otherUpstream = other.server;
    otherOrigin = other.origin;
    mockServer = setupServer(
      http.get(`${origin}/base/api/registered`, () => HttpResponse.json({ source: 'mock' })),
    );
    mockServer.listen({ onUnhandledRequest: onUnhandledApiRequest(`${origin}/base`) });
  });

  beforeEach(() => {
    receivedPaths.length = 0;
  });

  afterAll(async () => {
    mockServer.close();
    await Promise.all([closeUpstream(upstream), closeUpstream(otherUpstream)]);
  });

  it.each(['GET', 'POST'])('%s 미등록 API 요청을 외부로 보내지 않는다', async (method) => {
    const request = new Request(`${origin}/base/api/unknown`, {
      method,
      ...(method === 'POST' ? { body: '{"name":"test"}' } : {}),
    });

    await expect(fetch(request)).rejects.toThrow('Cannot bypass a request');
    expect(receivedPaths).toEqual([]);
  });

  it('등록된 API 요청은 모의 응답을 사용한다', async () => {
    const response = await fetch(`${origin}/base/api/registered`);

    await expect(response.json()).resolves.toEqual({ source: 'mock' });
    expect(receivedPaths).toEqual([]);
  });

  it('API 접두 경로 자체도 차단한다', async () => {
    await expect(fetch(`${origin}/base/api`)).rejects.toThrow('Cannot bypass a request');
    expect(receivedPaths).toEqual([]);
  });

  it('다른 origin의 API 요청은 통과한다', async () => {
    const response = await fetch(`${otherOrigin}/base/api/unknown`);

    expect(response.status).toBe(200);
    expect(receivedPaths).toEqual(['/base/api/unknown']);
  });

  it.each(['/base/api/icon.svg', '/base/api-other', '/other/api/unknown'])(
    '정적 자원과 범위 밖 요청은 통과한다: %s',
    async (path) => {
      const response = await fetch(`${origin}${path}`);

      expect(response.status).toBe(200);
      expect(receivedPaths).toEqual([path]);
    },
  );
});
