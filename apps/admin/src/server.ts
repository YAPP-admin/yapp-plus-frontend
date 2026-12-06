/** 빌드 대상의 SDK만 불러오고 준비된 어댑터를 모든 Start 요청에서 재사용합니다. */
import handler, { createServerEntry } from '@tanstack/react-start/server-entry';

const serverHandlerPromise = (
  SENTRY_CLOUDFLARE_BUILD
    ? import('./monitoring/server-cloudflare')
    : import('./monitoring/server-node')
).then(({ wrapServerHandler }) =>
  wrapServerHandler({
    fetch(request, opts) {
      return handler.fetch(request, opts);
    },
  }),
);

export default createServerEntry({
  async fetch(request, opts) {
    return (await serverHandlerPromise).fetch(request, opts);
  },
});
