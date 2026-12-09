// 외부 요청의 경로를 분기하고 Worker의 실행 버전을 노출합니다.
import { Hono } from 'hono';

type WebhooksEnv = {
  Bindings: {
    DEPLOY_COMMIT?: string;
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

app.notFound(() => new Response(null, { status: 404 }));

export default app;
