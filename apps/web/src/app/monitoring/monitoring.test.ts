/** 웹 수집 설정과 오류별 scope의 진단 정보를 검증합니다. */
import { describe, expect, it } from 'vitest';
import { readWebMonitoringConfig, webErrorContext } from './policy';

const CONFIG = {
  VITE_SENTRY_ENABLED: 'true',
  VITE_SENTRY_WEB_DSN: 'https://public@example.ingest.sentry.io/123',
  VITE_SENTRY_ENVIRONMENT: 'development',
  VITE_SENTRY_RELEASE: `web@${'a'.repeat(40)}`,
};

describe('수집 설정', () => {
  it('설정 없는 로컬·테스트·Preview와 명시적 비활성화는 초기화하지 않는다', () => {
    expect(readWebMonitoringConfig({})).toBeUndefined();
    expect(readWebMonitoringConfig({ ...CONFIG, VITE_SENTRY_ENABLED: 'false' })).toBeUndefined();
  });
  it('필수 값이 없거나 지원하지 않는 환경이면 예외 없이 수집을 비활성화한다', () => {
    expect(readWebMonitoringConfig(CONFIG)).toEqual({
      dsn: CONFIG.VITE_SENTRY_WEB_DSN,
      environment: 'development',
      release: CONFIG.VITE_SENTRY_RELEASE,
    });

    for (const values of [
      { VITE_SENTRY_ENVIRONMENT: 'preview' },
      { VITE_SENTRY_ENVIRONMENT: '' },
      { VITE_SENTRY_WEB_DSN: '' },
      { VITE_SENTRY_WEB_DSN: undefined },
      { VITE_SENTRY_RELEASE: '' },
      { VITE_SENTRY_ENABLED: 'tru' },
    ]) {
      expect(readWebMonitoringConfig({ ...CONFIG, ...values })).toBeUndefined();
    }
  });
});

it('일반 오류에는 현재 화면만 연결하고 API 진단을 만들지 않는다', () => {
  window.history.replaceState(null, '', '/notices/123?tab=all#detail');
  expect(webErrorContext(new Error('화면 오류'))).toEqual({ tags: { screen: '/notices/123' } });
});
