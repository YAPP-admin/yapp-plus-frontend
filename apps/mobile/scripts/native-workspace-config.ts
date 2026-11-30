/** workspace의 버전 별칭을 제외하고 설치·빌드 정책을 네이티브 보조 digest에 전달합니다. */
import { parse } from 'yaml';

/** catalog는 설치된 네이티브 구성의 Expo 지문으로 검사하며 다른 설정은 보존합니다. */
export function nativeWorkspaceConfig(source: string): string {
  const config: unknown = parse(source);
  if (typeof config !== 'object' || config === null || Array.isArray(config)) {
    throw new Error('workspace 설정 객체를 확인하세요.');
  }
  const buildSettings = Object.fromEntries(
    Object.entries(config).filter(([name]) => name !== 'catalog' && name !== 'catalogs'),
  );
  return JSON.stringify(buildSettings);
}

/** 운영의 base·testflight만 비교합니다. 운영 상속 구조가 바뀌면 비교 대상도 갱신합니다. */
export function productionEasConfig(source: string): string {
  const config: unknown = JSON.parse(source);
  if (typeof config !== 'object' || config === null || !('build' in config)) {
    throw new Error('EAS build 설정을 확인하세요.');
  }
  const build = config.build;
  if (
    typeof build !== 'object' ||
    build === null ||
    !('base' in build) ||
    !('testflight' in build)
  ) {
    throw new Error('EAS base·testflight 프로필을 확인하세요.');
  }
  return JSON.stringify({
    build: { base: build.base, testflight: build.testflight },
    cli: 'cli' in config ? config.cli : undefined,
  });
}
