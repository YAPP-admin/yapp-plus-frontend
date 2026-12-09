// Queue 알림의 환경별 전송과 재시도 정책을 검증합니다.
import { afterEach, describe, expect, it, vi } from 'vitest';

import { consumeAlerts } from './consumer';

const message = {
  version: 1,
  traceId: '123e4567-e89b-42d3-a456-426614174000',
  project: 'yapp-plus-web',
  environment: 'production',
  eventId: 'event',
  issueId: 'issue',
  title: '민감한 오류 제목',
  rule: 'rule',
  url: 'https://sentry.io/organizations/yapp-0k/issues/1/',
};
const env = {
  WEBHOOKS_DISCORD_DEV_WEBHOOK_URL: 'https://discord.com/api/webhooks/123/dev-token',
  WEBHOOKS_DISCORD_PRD_WEBHOOK_URL: 'https://discord.com/api/webhooks/456/prod-token',
};

function queueMessage(body: unknown = message, attempts = 1) {
  return {
    body,
    attempts,
    ack: vi.fn<() => void>(),
    retry: vi.fn<(options?: { delaySeconds?: number }) => void>(),
  };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('Discord 알림 전송', () => {
  it.each([
    ['production', '/456/prod-token'],
    ['development', '/123/dev-token'],
  ])('%s 채널에 보낸다', async (environment, path) => {
    const send = vi.fn<typeof fetch>().mockResolvedValue(new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', send);
    const item = queueMessage({ ...message, environment });
    await consumeAlerts({ messages: [item] }, env);
    const target = send.mock.calls[0]?.[0];
    expect(target).toBeInstanceOf(URL);
    if (!(target instanceof URL)) {
      throw new Error('전송 URL이 없습니다');
    }
    expect(target.pathname).toContain(path);
    expect(target.searchParams.get('wait')).toBe('true');
    expect(send).toHaveBeenCalledOnce();
    expect(item.ack).toHaveBeenCalledOnce();
    expect(item.retry).not.toHaveBeenCalled();
  });

  it.each([1, 2, 3])('네트워크 오류 시 %i번째 재시도를 예약한다', async (attempts) => {
    vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockRejectedValue(new Error('secret-token')));
    const item = queueMessage(message, attempts);
    await consumeAlerts({ messages: [item] }, env);
    expect(item.retry).toHaveBeenCalledWith({ delaySeconds: 30 * 2 ** (attempts - 1) });
    expect(item.ack).not.toHaveBeenCalled();
  });

  it('서버 오류를 재시도하고 네 번째 실패는 기록 후 완료한다', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 500 })),
    );
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const first = queueMessage();
    const last = queueMessage(message, 4);
    await consumeAlerts({ messages: [first, last] }, env);
    expect(first.retry).toHaveBeenCalledWith({ delaySeconds: 30 });
    expect(last.retry).not.toHaveBeenCalled();
    expect(last.ack).toHaveBeenCalledOnce();
    expect(log).toHaveBeenCalledWith(
      expect.objectContaining({
        reason: 'retry_exhausted',
        traceId: message.traceId,
        project: message.project,
        environment: message.environment,
      }),
    );
    expect(JSON.stringify(log.mock.calls)).not.toContain(message.title);
    expect(JSON.stringify(log.mock.calls)).not.toContain('prod-token');
  });

  it.each([
    [{ 'Retry-After': '4.2' }, '{}', 5],
    [{}, '{"retry_after":2.5}', 3],
    [{}, '{}', 30],
  ])('요청 제한에는 응답의 대기 시간을 따른다', async (headers, body, delaySeconds) => {
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>().mockResolvedValue(new Response(body, { status: 429, headers })),
    );
    const item = queueMessage();
    await consumeAlerts({ messages: [item] }, env);
    expect(item.retry).toHaveBeenCalledWith({ delaySeconds });
    expect(item.ack).not.toHaveBeenCalled();
  });

  it('24시간을 초과하는 요청 제한은 조기 재시도하지 않고 실패를 기록한다', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn<typeof fetch>()
        .mockResolvedValue(
          new Response(null, { status: 429, headers: { 'Retry-After': '86401' } }),
        ),
    );
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const item = queueMessage();
    await consumeAlerts({ messages: [item] }, env);
    expect(item.retry).not.toHaveBeenCalled();
    expect(item.ack).toHaveBeenCalledOnce();
    expect(log).toHaveBeenCalledWith(
      expect.objectContaining({
        reason: 'retry_exhausted',
        traceId: message.traceId,
        project: message.project,
        environment: message.environment,
      }),
    );
  });

  it.each([400, 401, 403, 404])('HTTP %i는 재시도하지 않는다', async (status) => {
    vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status })));
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const item = queueMessage();
    await consumeAlerts({ messages: [item] }, env);
    expect(item.ack).toHaveBeenCalledOnce();
    expect(item.retry).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalledWith(expect.objectContaining({ reason: 'discord_http_error' }));
  });

  it.each([
    'https://evil.example/webhook',
    'http://discord.com/api/webhooks/123/token',
    'https://user@discord.com/api/webhooks/123/token',
  ])('유효하지 않은 Discord 설정을 거부한다', async (webhook) => {
    const send = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', send);
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const item = queueMessage();
    await consumeAlerts({ messages: [item] }, { WEBHOOKS_DISCORD_PRD_WEBHOOK_URL: webhook });
    expect(send).not.toHaveBeenCalled();
    expect(item.ack).toHaveBeenCalledOnce();
    expect(log).toHaveBeenCalledWith(expect.objectContaining({ reason: 'invalid_webhook_config' }));
  });

  it('잘못된 메시지는 재시도하지 않는다', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const item = queueMessage({ ...message, version: 2 });
    await consumeAlerts({ messages: [item] }, env);
    expect(item.ack).toHaveBeenCalledOnce();
    expect(item.retry).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalledWith(expect.objectContaining({ reason: 'invalid_message' }));
  });
});
