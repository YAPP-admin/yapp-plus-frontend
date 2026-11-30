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

/** 저장소의 EAS 설정에서 비교 대상만 추출합니다. 설정 유효성 검사는 EAS가 담당합니다. */
export function nativeEasConfig(source: string, profile: 'testflight' | 'testflight-dev'): string {
  const config: { build: Record<string, unknown>; cli?: unknown } = JSON.parse(source);
  // 현재 운영은 base를 상속하고 Dev는 독립 프로필입니다. 상속 변경 시 이 목록도 갱신합니다.
  const names = profile === 'testflight' ? ['base', 'testflight'] : ['testflight-dev'];
  const build = Object.fromEntries(names.map((name) => [name, config.build[name]]));
  return JSON.stringify({ build, cli: config.cli });
}
