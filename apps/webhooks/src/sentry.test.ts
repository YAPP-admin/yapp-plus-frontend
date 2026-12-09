// Sentry 원본 서명과 수신·보관 경계를 검증합니다.
import { describe, expect, it, vi } from 'vitest';

import { toDiscordMessage } from './discord';
import { app as worker } from './index';
import type { SentryAlertMessageV1 } from './message';

const SECRET = 'test-secret';
const event = {
  event_id: 'event-id',
  issue_id: '123',
  project: 4512535891542016,
  title: 'Test @everyone',
  web_url: 'https://sentry.io/organizations/yapp-0k/issues/123/?private=1',
  tags: [['environment', 'production']],
  release: 'web@sha',
  datetime: '2026-12-09T00:00:00Z',
};
const payload = { action: 'triggered', data: { event, triggered_rule: 'new issue' } };

async function signedRequest(body: string, resource = 'event_alert') {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(SECRET),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body));
  const hex = Array.from(new Uint8Array(signature), (n) => n.toString(16).padStart(2, '0')).join(
    '',
  );
  return new Request('https://example.invalid/webhooks/sentry', {
    method: 'POST',
    body,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'sentry-hook-resource': resource,
      'sentry-hook-signature': hex,
    },
  });
}

const post = (
  request: Request,
  send: (message: SentryAlertMessageV1) => Promise<void>,
  secret = SECRET,
) => worker.fetch(request, { WEBHOOKS_SENTRY_CLIENT_SECRET: secret, ALERT_QUEUE: { send } });

describe('Sentry 웹훅', () => {
  it('서명된 원본을 검증하고 필요한 필드만 보관한 뒤 성공한다', async () => {
    const send = vi
      .fn<(message: SentryAlertMessageV1) => Promise<void>>()
      .mockResolvedValue(undefined);
    const request = await signedRequest(JSON.stringify(payload, null, 2));
    expect((await post(request, send)).status).toBe(202);
    expect(send).toHaveBeenCalledOnce();
    const message = send.mock.calls[0]?.[0];
    expect(message).toMatchObject({
      version: 1,
      project: 'yapp-plus-web',
      environment: 'production',
      eventId: 'event-id',
      issueId: '123',
      url: 'https://sentry.io/organizations/yapp-0k/issues/123/',
    });
    expect(message).not.toHaveProperty('tags');
    if (!message) {
      throw new Error('큐 메시지가 없습니다');
    }
    expect(toDiscordMessage(message).allowed_mentions.parse).toEqual([]);
  });

  it('허용한 진단 정보만 정제해 Discord에 표시한다', async () => {
    const send = vi
      .fn<(message: SentryAlertMessageV1) => Promise<void>>()
      .mockResolvedValue(undefined);
    const body = {
      ...payload,
      data: {
        ...payload.data,
        event: {
          ...event,
          tags: [
            ['environment', 'production'],
            ['screen', '/attendance/:detail'],
            ['api_method', 'GET'],
            ['api_endpoint', '/api/generations/123/sessions?token=secret'],
            ['http_status', '503'],
            ['user', 'private-user'],
          ],
          exception: {
            values: [
              {
                type: 'TypeError',
                value: 'private value',
                stacktrace: {
                  frames: [
                    { in_app: false, filename: '/private/vendor.js', lineno: 1 },
                    {
                      in_app: true,
                      filename: 'https://app.example/src/attendance.tsx?token=secret',
                      lineno: 42,
                    },
                  ],
                },
              },
            ],
          },
        },
      },
    };
    expect((await post(await signedRequest(JSON.stringify(body)), send)).status).toBe(202);
    const message = send.mock.calls[0]?.[0];
    expect(message).toMatchObject({
      screen: '/attendance/:detail',
      method: 'GET',
      endpoint: '/api/generations/123/sessions',
      status: '503',
      errorType: 'TypeError',
      location: 'attendance.tsx:42',
    });
    expect(JSON.stringify(message)).not.toMatch(/secret|private-user|private value|vendor/);
    if (!message) {
      throw new Error('큐 메시지가 없습니다');
    }
    const embed = toDiscordMessage(message).embeds[0];
    expect(embed?.fields).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: 'API', value: 'GET /api/generations/123/sessions 503' }),
        expect.objectContaining({ name: '화면', value: '/attendance/:detail' }),
        expect.objectContaining({ name: '코드 위치', value: 'attendance.tsx:42' }),
      ]),
    );
    expect(embed?.timestamp).toBe('2026-12-09T00:00:00.000Z');
  });

  it('잘못된 선택 정보는 생략하고 알림을 보낸다', async () => {
    const send = vi
      .fn<(message: SentryAlertMessageV1) => Promise<void>>()
      .mockResolvedValue(undefined);
    const body = {
      ...payload,
      data: {
        ...payload.data,
        event: {
          ...event,
          tags: [
            ['environment', 'production'],
            ['screen', 'https://example.com/private'],
            ['api_endpoint', 'https://example.com/private'],
            ['api_method', 'TRACE'],
            ['http_status', 'secret'],
          ],
          exception: { values: 'invalid' },
        },
      },
    };
    expect((await post(await signedRequest(JSON.stringify(body)), send)).status).toBe(202);
    const message = send.mock.calls[0]?.[0];
    expect(message).not.toHaveProperty('screen');
    expect(message).not.toHaveProperty('endpoint');
    expect(message).not.toHaveProperty('method');
    expect(message).not.toHaveProperty('status');
    expect(message).not.toHaveProperty('errorType');
  });

  it('변조된 본문과 누락된 서명을 거부한다', async () => {
    const send = vi
      .fn<(message: SentryAlertMessageV1) => Promise<void>>()
      .mockResolvedValue(undefined);
    const original = await signedRequest(JSON.stringify(payload));
    const forged = new Request(original.url, {
      method: 'POST',
      headers: original.headers,
      body: '{}',
    });
    expect((await post(forged, send)).status).toBe(401);
    expect(
      (
        await post(
          new Request(original.url, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: '{}',
          }),
          send,
        )
      ).status,
    ).toBe(401);
    expect(send).not.toHaveBeenCalled();
  });

  it('잘못된 본문 및 URL을 거부하고 지원하지 않는 환경은 무시한다', async () => {
    const send = vi
      .fn<(message: SentryAlertMessageV1) => Promise<void>>()
      .mockResolvedValue(undefined);
    expect((await post(await signedRequest('{'), send)).status).toBe(400);
    const badUrl = {
      ...payload,
      data: { ...payload.data, event: { ...event, web_url: 'https://evil.example/' } },
    };
    expect((await post(await signedRequest(JSON.stringify(badUrl)), send)).status).toBe(400);
    const other = {
      ...payload,
      data: { ...payload.data, event: { ...event, tags: [['environment', 'staging']] } },
    };
    expect((await post(await signedRequest(JSON.stringify(other)), send)).status).toBe(204);
    expect(send).not.toHaveBeenCalled();
  });

  it('큐 저장 전에는 응답하지 않고 저장 실패를 성공으로 처리하지 않는다', async () => {
    let finish: (() => void) | undefined;
    const send = vi.fn<(message: SentryAlertMessageV1) => Promise<void>>(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    const response = post(await signedRequest(JSON.stringify(payload)), send);
    await vi.waitFor(() => expect(finish).toBeDefined());
    finish?.();
    expect((await response).status).toBe(202);
    expect(
      (
        await post(await signedRequest(JSON.stringify(payload)), () =>
          Promise.reject(new Error('failed')),
        )
      ).status,
    ).toBe(500);
  });

  it.each([
    [4512535891476480, 'development', 'yapp-plus-admin'],
    [4512535891607552, 'production', 'yapp-plus-mobile'],
    [4512535891542016, 'development', 'yapp-plus-web'],
  ])('프로젝트와 환경을 정확히 보관한다', async (project, environment, expected) => {
    const send = vi
      .fn<(message: SentryAlertMessageV1) => Promise<void>>()
      .mockResolvedValue(undefined);
    const body = {
      ...payload,
      data: { ...payload.data, event: { ...event, project, tags: [['environment', environment]] } },
    };
    expect((await post(await signedRequest(JSON.stringify(body)), send)).status).toBe(202);
    expect(send.mock.calls[0]?.[0]).toMatchObject({ project: expected, environment });
  });

  it('임의의 1 MiB 제한을 적용하지 않는다', async () => {
    const send = vi
      .fn<(message: SentryAlertMessageV1) => Promise<void>>()
      .mockResolvedValue(undefined);
    const body = JSON.stringify({ ...payload, ignored: 'x'.repeat(1024 * 1024) });
    expect((await post(await signedRequest(body), send)).status).toBe(202);
  });

  it('Discord embed의 필드 길이와 멘션을 제한한다', () => {
    const message: SentryAlertMessageV1 = {
      version: 1,
      traceId: 'trace',
      project: 'yapp-plus-web',
      environment: 'production',
      eventId: 'event',
      issueId: 'issue',
      title: 'x'.repeat(300),
      rule: 'y'.repeat(1200),
      url: 'https://sentry.io/organizations/yapp-0k/issues/1/',
    };
    const result = toDiscordMessage(message);
    expect(result.embeds[0]?.title.length).toBe(256);
    expect(result.embeds[0]?.fields[2]?.value.length).toBe(1024);
    expect(result.allowed_mentions.parse).toEqual([]);
  });

  it('지원하지 않는 이벤트를 무시한다', async () => {
    const send = vi
      .fn<(message: SentryAlertMessageV1) => Promise<void>>()
      .mockResolvedValue(undefined);
    expect((await post(await signedRequest('{}', 'issue'), send)).status).toBe(204);
    expect(send).not.toHaveBeenCalled();
  });
});
