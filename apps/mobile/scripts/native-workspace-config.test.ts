/** 웹 전용 실행 차단 예외가 모바일 설치 정책 변경까지 숨기지 않는지 검증합니다. */
import { expect, it } from 'vitest';
import { nativeWorkspaceConfig } from './native-workspace-config';

const base = 'allowBuilds:\n  esbuild: true\n';
it('core-js 3.51.0의 정확한 차단 값만 네이티브 비교에서 제외한다', () => {
  expect(nativeWorkspaceConfig(`${base}  core-js@3.51.0: false\n`)).toBe(
    nativeWorkspaceConfig(base),
  );
});

it.each([
  'core-js@3.51.0: true',
  'core-js@3.51.0: "false"',
  'core-js@3.51.1: false',
  'core-js: false',
  'other-package: false',
])('다른 버전·허용 값·패키지 변경은 유지한다: %s', (entry) => {
  expect(nativeWorkspaceConfig(`${base}  ${entry}\n`)).not.toBe(nativeWorkspaceConfig(base));
});

it('기존 설치 정책과 다른 workspace 설정도 계속 비교한다', () => {
  expect(nativeWorkspaceConfig('allowBuilds:\n  esbuild: false\n')).not.toBe(
    nativeWorkspaceConfig(base),
  );
  expect(nativeWorkspaceConfig(`${base}minimumReleaseAge: 1440\n`)).not.toBe(
    nativeWorkspaceConfig(base),
  );
});
