// 외부 요청의 경로를 분기하고 Worker의 실행 버전을 노출합니다.
import { Hono } from 'hono';

import { consumeAlerts } from './consumer';
import { receiveLinear } from './linear';
import type { AlertMessageV1 } from './message';
import { receiveSentryAlert } from './sentry';

type WebhooksEnv = {
  Bindings: {
    DEPLOY_COMMIT?: string;
    WEBHOOKS_DISCORD_DEV_WEBHOOK_URL?: string;
    WEBHOOKS_DISCORD_PRD_WEBHOOK_URL?: string;
    WEBHOOKS_SENTRY_CLIENT_SECRET?: string;
    WEBHOOKS_LINEAR_SIGNING_SECRET?: string;
    WEBHOOKS_LINEAR_ENABLED?: string;
    WEBHOOKS_DISCORD_LINEAR_WEBHOOK_URL?: string;
    ALERT_QUEUE?: { send(message: AlertMessageV1): Promise<void> };
  };
};

// 테스트에서는 HTTP 경계를 직접 호출하고 런타임에서는 fetch와 queue를 함께 노출합니다.
export const app = new Hono<WebhooksEnv>();

app.use('/health', async (context, next) => {
  if (context.req.method !== 'GET') {
    return new Response(null, { status: 405, headers: { Allow: 'GET' } });
  }

  await next();
  return context.res;
});

app.get('/health', (context) =>
  context.json({ status: 'ok', commit: context.env.DEPLOY_COMMIT ?? null }),
);

app.use('/webhooks/sentry', async (context, next) => {
  if (context.req.method !== 'POST') {
    return new Response(null, { status: 405, headers: { Allow: 'POST' } });
  }

  await next();
  return context.res;
});

app.post('/webhooks/sentry', (context) =>
  receiveSentryAlert(
    context.req.raw,
    context.env.WEBHOOKS_SENTRY_CLIENT_SECRET,
    context.env.ALERT_QUEUE,
  ),
);

app.notFound(() => new Response(null, { status: 404 }));

app.all('/webhooks/linear', (context) => {
  if (context.req.method !== 'POST') {
    return new Response(null, { status: 405, headers: { Allow: 'POST' } });
  }
  if (context.env.WEBHOOKS_LINEAR_ENABLED === 'false') {
    return new Response(null, { status: 503 });
  }
  return receiveLinear(
    context.req.raw,
    context.env.WEBHOOKS_LINEAR_SIGNING_SECRET,
    context.env.ALERT_QUEUE,
  );
});

export default {
  fetch: app.fetch,
  queue: consumeAlerts,
};
