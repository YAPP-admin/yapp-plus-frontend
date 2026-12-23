/** Node 서버가 Start 진입점을 불러오기 전에 초기화하고 공식 SDK middleware를 제공합니다. */
import * as Sentry from '@sentry/tanstackstart-react';
import type { Register } from '@tanstack/react-router';
import type { RequestHandler } from '@tanstack/react-start/server';
import { createServerOptions } from './server-options';

/** Nitro 시작 시 호출하며 로컬·불완전한 설정에서는 SDK를 초기화하지 않습니다. */
export function initializeNodeMonitoring() {
  try {
    const options = createServerOptions(process.env, 'node');

    if (options.enabled) {
      Sentry.init(options);
    }
  } catch {
    // 초기화 실패로 서버 시작을 중단하지 않습니다. 요청 실행은 SDK에 맡깁니다.
  }
}

/** 요청과 Start opts를 유지하며 Node SDK의 응답·serverless flush 처리를 사용합니다. */
export function wrapServerHandler(entry: { fetch: RequestHandler<Register> }) {
  return Sentry.wrapFetchWithSentry(entry);
}
export {
  sentryGlobalRequestMiddleware,
  sentryGlobalFunctionMiddleware,
} from '@sentry/tanstackstart-react';
