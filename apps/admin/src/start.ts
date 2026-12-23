/** 서버 전용 수집 middleware를 연결하고 custom Start에서 기본 CSRF 보호를 유지합니다. */
import {
  createCsrfMiddleware,
  createIsomorphicFn,
  createMiddleware,
  createStart,
} from '@tanstack/react-start';

const configureStart = createIsomorphicFn()
  .server(async () => {
    const { sentryGlobalRequestMiddleware, sentryGlobalFunctionMiddleware } =
      await (SENTRY_CLOUDFLARE_BUILD
        ? import('./monitoring/server-cloudflare')
        : import('./monitoring/server-node'));
    const { setResponseHeader } = await import('@tanstack/react-start/server');
    const profilingPolicy = createMiddleware().server(({ next }) => {
      setResponseHeader('Document-Policy', 'js-profiling');

      return next();
    });
    const csrfMiddleware = createCsrfMiddleware({
      filter: (ctx) => ctx.handlerType === 'serverFn',
    });

    return {
      requestMiddleware: [sentryGlobalRequestMiddleware, profilingPolicy, csrfMiddleware],
      functionMiddleware: [sentryGlobalFunctionMiddleware],
    };
  })
  .client(() => ({}));

/** 브라우저 빌드는 서버 모듈을 제거하며 서버는 SDK scope 안에서 middleware를 실행합니다. */
export const startInstance = createStart(configureStart);
