/** workspace의 버전 별칭을 제외하고 설치·빌드 정책을 네이티브 보조 digest에 전달합니다. */
import { parse } from 'yaml';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** catalog는 설치된 네이티브 구성의 Expo 지문으로 검사하며 다른 설정은 보존합니다. */
export function nativeWorkspaceConfig(source: string): string {
  const config: unknown = parse(source);
  if (!isRecord(config)) {
    throw new Error('workspace 설정 객체를 확인하세요.');
  }
  const entries: [string, unknown][] = Object.entries(config);
  const buildSettings = Object.fromEntries(
    entries.filter(([name]) => name !== 'catalog' && name !== 'catalogs'),
  );
  const allowBuilds = buildSettings.allowBuilds;
  if (typeof allowBuilds === 'object' && allowBuilds !== null && !Array.isArray(allowBuilds)) {
    // 웹 PostHog의 후원 안내 스크립트 차단만 제외합니다. 버전·허용 값 변경은 계속 검사합니다.
    // 해당 전이 의존성을 제거하거나 native에서도 사용하게 되면 이 예외를 재검토합니다.
    buildSettings.allowBuilds = Object.fromEntries(
      Object.entries(allowBuilds).filter(
        ([name, allowed]) => !(name === 'core-js@3.51.0' && allowed === false),
      ),
    );
  }
  return JSON.stringify(buildSettings);
}

/** 운영 비교에 쓰는 base·testflight만 추출합니다. 프로필 유효성 검사는 EAS가 담당합니다. */
export function nativeEasConfig(source: string): string {
  const config: unknown = JSON.parse(source);
  if (!isRecord(config) || !isRecord(config.build)) {
    throw new Error('EAS 설정의 루트와 build가 객체인지 확인하세요.');
  }

  return JSON.stringify({
    build: { base: config.build.base, testflight: config.build.testflight },
    cli: config.cli,
  });
}
