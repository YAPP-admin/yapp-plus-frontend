/** 테스트가 요청의 응답 시점을 직접 정하도록 합니다. */
import { onTestFinished } from 'vitest';

/** 검증 중 실패하더라도 대기 중인 핸들러가 종료되도록 응답을 해제합니다. */
export function holdResponse() {
  let resolve: (() => void) | undefined;
  const ready = new Promise<void>((done) => {
    resolve = done;
  });
  const release = () => resolve?.();
  onTestFinished(release);

  return { ready, release };
}
