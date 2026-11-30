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

/** 운영 프로필과 상속 설정만 비교하며 다른 앱의 프로필 추가는 운영 변경으로 보지 않습니다. */
export function productionEasConfig(source: string): string {
  const config: unknown = JSON.parse(source);
  if (typeof config !== 'object' || config === null || !('build' in config)) {
    throw new Error('EAS build 설정을 확인하세요.');
  }
  const build = config.build;
  if (typeof build !== 'object' || build === null) {
    throw new Error('EAS build 설정을 확인하세요.');
  }
  const profiles = Object.fromEntries(Object.entries(build));
  const selected: Record<string, unknown> = {};
  let name = 'testflight';
  while (name) {
    const profile: unknown = profiles[name];
    if (
      name in selected ||
      typeof profile !== 'object' ||
      profile === null ||
      Array.isArray(profile)
    ) {
      throw new Error('운영 EAS 프로필 상속을 확인하세요.');
    }
    selected[name] = profile;
    const parent: unknown = 'extends' in profile ? profile.extends : '';
    if (typeof parent !== 'string') {
      throw new Error('운영 EAS 프로필 상속 이름을 확인하세요.');
    }
    name = parent;
  }
  return JSON.stringify({ build: selected, cli: 'cli' in config ? config.cli : undefined });
}
