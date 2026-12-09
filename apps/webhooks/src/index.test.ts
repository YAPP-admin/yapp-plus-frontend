// Worker 상태 확인 경로와 미지원 요청의 응답을 검증합니다.
import { describe, expect, it } from 'vitest';

import { app as worker } from './index';

describe('Worker HTTP 경계', () => {
  it('상태와 배포 commit을 반환하고 로컬에서는 null을 반환한다', async () => {
    const deployed = await worker.request('/health', undefined, { DEPLOY_COMMIT: 'commit-sha' });
    expect(deployed.status).toBe(200);
    await expect(deployed.json()).resolves.toEqual({ status: 'ok', commit: 'commit-sha' });
    const local = await worker.request('/health', undefined, {});
    await expect(local.json()).resolves.toEqual({ status: 'ok', commit: null });
  });

  it.each(['POST', 'HEAD'])('상태 경로의 %s 메서드에 허용된 메서드를 안내한다', async (method) => {
    const response = await worker.request('/health', { method }, {});
    expect(response.status).toBe(405);
    expect(response.headers.get('Allow')).toBe('GET');
  });

  it('알 수 없는 경로를 찾을 수 없음으로 응답한다', async () => {
    const response = await worker.request('/unknown', undefined, {});
    expect(response.status).toBe(404);
  });

  it('Linear 수신이 비활성화되면 이전 secret이 남아 있어도 요청을 거부한다', async () => {
    const response = await worker.request(
      '/webhooks/linear',
      { method: 'POST' },
      {
        WEBHOOKS_LINEAR_ENABLED: 'false',
        WEBHOOKS_LINEAR_SIGNING_SECRET: 'old-secret',
      },
    );
    expect(response.status).toBe(503);
  });
});
