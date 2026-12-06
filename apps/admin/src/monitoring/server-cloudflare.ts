/** Nitro의 요청별 바인딩·실행 컨텍스트를 Worker SDK에 연결하며 Start의 호출 계약을 보존합니다. */
import { withSentry, type CloudflareOptions } from '@sentry/cloudflare';
import type { Register } from '@tanstack/react-router';
import type { RequestHandler } from '@tanstack/react-start/server';

type ServerEntry = { fetch: RequestHandler<Register> };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** 설정은 요청별 바인딩에서 읽습니다. 설정·래퍼 구성 실패만 우회하고 요청 실행과 전송 처리는 SDK에 맡깁니다. */
export function wrapCloudflareHandler(
  entry: ServerEntry,
  readOptions: (env: Record<string, unknown>) => CloudflareOptions,
): ServerEntry {
  return {
    fetch(request, opts) {
      let fetchRequest = () => entry.fetch(request, opts);
      try {
        const runtime: unknown = Reflect.get(request, 'runtime');
        const cloudflare = isRecord(runtime) ? runtime.cloudflare : undefined;
        if (
          isRecord(cloudflare) &&
          isRecord(cloudflare.env) &&
          isRecord(cloudflare.context) &&
          typeof cloudflare.context.waitUntil === 'function'
        ) {
          const { env, context } = cloudflare;
          const options = readOptions(env);
          const wrapped = withSentry(() => options, {
            fetch(req: Request, _env: Record<string, unknown>, _context: object) {
              return entry.fetch(req, opts);
            },
          });
          fetchRequest = () => wrapped.fetch(request, env, context);
        }
      } catch {
        // 앱이 소유한 설정·래퍼 구성 실패만 우회합니다.
      }
      return fetchRequest();
    },
  };
}
