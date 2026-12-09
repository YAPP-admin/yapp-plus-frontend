// 큐의 Sentry·Linear 알림을 Discord에 전송하고 일시적 실패를 재시도합니다.
import { z } from 'zod';

import { toDiscordMessage, toLinearDiscordMessage } from './discord';
import { alertMessageSchema } from './message';

// Discord URL은 출처·환경별 Worker secret에서만 읽습니다.
type DiscordSecrets = {
  WEBHOOKS_DISCORD_DEV_WEBHOOK_URL?: string;
  WEBHOOKS_DISCORD_PRD_WEBHOOK_URL?: string;
  WEBHOOKS_DISCORD_LINEAR_WEBHOOK_URL?: string;
};

type AlertMessage = {
  body: unknown;
  attempts: number;
  ack(): void;
  retry(options?: { delaySeconds?: number }): void;
};

const MAX_RETRIES = 3;
const MAX_DELAY_SECONDS = 86_400;
const discordWebhookSchema = z
  .url({ protocol: /^https$/, hostname: /^discord\.com$/ })
  .refine((value) => {
    const url = new URL(value);
    return !url.username && !url.password && !url.port;
  });
const rateLimitSchema = z.object({ retry_after: z.number().positive().finite() });

// 실패 원문에는 webhook secret이 있을 수 있어 사유와 상태만 기록합니다.
function failMessage(item: AlertMessage, reason: string, status?: number): void {
  const message = alertMessageSchema.safeParse(item.body);
  const traceId = message.success ? z.uuid().safeParse(message.data.traceId) : undefined;
  console.error({
    event: 'discord_alert_failed',
    reason,
    status,
    attempts: item.attempts,
    ...(message.success ? { source: message.data.source ?? 'sentry' } : {}),
    ...(message.success && message.data.source !== 'linear'
      ? { project: message.data.project, environment: message.data.environment }
      : {}),
    ...(traceId?.success ? { traceId: traceId.data } : {}),
  });
  item.ack();
}

function retryMessage(item: AlertMessage, delaySeconds: number, status?: number): void {
  if (item.attempts > MAX_RETRIES || delaySeconds > MAX_DELAY_SECONDS) {
    failMessage(item, 'retry_exhausted', status);
    return;
  }
  item.retry({ delaySeconds });
}

async function rateLimitDelay(response: Response, fallback: number): Promise<number> {
  const header = response.headers.get('retry-after');
  const seconds = header === null || header.trim() === '' ? NaN : Number(header);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.ceil(seconds);
  }
  try {
    const body: unknown = await response.json();
    const parsed = rateLimitSchema.safeParse(body);
    return parsed.success ? Math.ceil(parsed.data.retry_after) : fallback;
  } catch {
    return fallback;
  }
}

// 일시적인 오류만 최대 3회 재시도하며 그 외 실패는 안전하게 기록합니다.
export async function consumeAlerts(
  batch: { messages: readonly AlertMessage[] },
  env: DiscordSecrets,
): Promise<void> {
  for (const item of batch.messages) {
    const message = alertMessageSchema.safeParse(item.body);
    if (!message.success) {
      failMessage(item, 'invalid_message');
      continue;
    }
    const destinations = {
      linear: env.WEBHOOKS_DISCORD_LINEAR_WEBHOOK_URL,
      production: env.WEBHOOKS_DISCORD_PRD_WEBHOOK_URL,
      development: env.WEBHOOKS_DISCORD_DEV_WEBHOOK_URL,
    };
    const destination =
      destinations[message.data.source === 'linear' ? 'linear' : message.data.environment];
    const webhook = discordWebhookSchema.safeParse(destination);
    if (!webhook.success) {
      failMessage(item, 'invalid_webhook_config');
      continue;
    }
    const url = new URL(webhook.data);
    url.search = '';
    url.hash = '';
    url.searchParams.set('wait', 'true');
    const delay = 30 * 2 ** Math.max(0, item.attempts - 1);
    let response: Response;
    try {
      response = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(
          message.data.source === 'linear'
            ? toLinearDiscordMessage(message.data)
            : toDiscordMessage(message.data),
        ),
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      retryMessage(item, delay);
      continue;
    }
    if (response.ok) {
      item.ack();
    } else if (response.status === 429) {
      retryMessage(item, await rateLimitDelay(response, delay), response.status);
    } else if (response.status >= 500) {
      retryMessage(item, delay, response.status);
    } else {
      failMessage(item, 'discord_http_error', response.status);
    }
  }
}
