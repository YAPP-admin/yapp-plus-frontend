// 외부 요청의 경로를 분기하고 Worker의 실행 버전을 노출합니다.
import { Hono } from 'hono';

import type { SentryAlertMessageV1 } from './message';
import { receiveSentryAlert } from './sentry';

type WebhooksEnv = {
  Bindings: {
    DEPLOY_COMMIT?: string;
    WEBHOOKS_SENTRY_CLIENT_SECRET?: string;
    ALERT_QUEUE?: { send(message: SentryAlertMessageV1): Promise<void> };
  };
};

const app = new Hono<WebhooksEnv>();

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

export default app;
