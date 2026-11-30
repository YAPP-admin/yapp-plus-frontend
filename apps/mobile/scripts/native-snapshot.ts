/// <reference types="node" />

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { getConfig } from 'expo/config';
import { createFingerprintAsync } from 'expo/fingerprint';
import { nativeEasConfig, nativeWorkspaceConfig } from './native-workspace-config.ts';

// 검사기는 base에서 가져오고, 각 checkout의 의존성과 Expo 설정은 격리 설치합니다.
const root = resolve(process.argv[2] ?? '.');
const output = resolve(process.argv[3] ?? 'native.json');
const app = resolve(root, 'apps/mobile');
// 프로필 인자가 없는 기존 CI는 운영 비교를 유지합니다.
const profile = process.argv[4] ?? 'testflight';
if (profile !== 'testflight' && profile !== 'testflight-dev') {
  throw new Error('비교할 TestFlight 프로필을 확인하세요.');
}
if (profile === 'testflight-dev' && process.env.APP_VARIANT !== 'dev') {
  throw new Error('Dev 지문에는 APP_VARIANT=dev 설정이 필요합니다.');
}
const { exp } = getConfig(app, { skipSDKVersionRequirement: true });
if (
  typeof exp.runtimeVersion !== 'object' ||
  exp.runtimeVersion.policy !== 'appVersion' ||
  exp.ios?.runtimeVersion ||
  typeof exp.version !== 'string'
) {
  throw new Error('iOS runtime은 공통 appVersion 정책을 사용해야 합니다.');
}
const fingerprint = await createFingerprintAsync(app, { platforms: ['ios'], silent: true });
// Expo는 autolinking 수집 실패를 빈 결과로 반환할 수 있습니다.
if (
  !['expoConfig', 'expoAutolinkingConfig:ios', 'rncoreAutolinkingConfig:ios'].every((id) =>
    fingerprint.sources.some((source) => source.type === 'contents' && source.id === id),
  ) ||
  fingerprint.sources.some((source) => !source.hash)
) {
  throw new Error('iOS 네이티브 수집 결과가 불완전합니다.');
}
// balanced 지문에서 제외되는 빌드 도구·patch·autolinking 설정을 보완합니다.
// 루트 package.json 전체는 비교하지 않고 실제 네이티브 구성은 Expo 지문으로 확인합니다.
// 운영과 Dev의 EAS 프로필을 분리해 다른 환경의 변경을 빌드 변경으로 판단하지 않습니다.
const digest = createHash('sha256');
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function readObject(file: string): Record<string, unknown> {
  const value: unknown = JSON.parse(readFileSync(resolve(app, file), 'utf8'));
  if (!isRecord(value)) {
    throw new Error('빌드 설정 객체를 확인하세요.');
  }
  return value;
}
const easSource = readFileSync(resolve(app, 'eas.json'), 'utf8');
const eas = nativeEasConfig(easSource, profile);
const pkg = readObject('package.json');
digest.update(JSON.stringify({ eas, expo: pkg.expo }));
const files = execFileSync(
  'git',
  [
    'ls-files',
    '-z',
    '--',
    'mise.toml',
    'mise.lock',
    'pnpm-workspace.yaml',
    '.npmrc',
    'patches/**',
    'apps/mobile/patches/**',
    'apps/mobile/.easignore',
    'apps/mobile/.fingerprintignore',
    'apps/mobile/fingerprint.config.*',
    'apps/mobile/react-native.config.*',
  ],
  { cwd: root, encoding: 'utf8' },
)
  .split('\0')
  .filter(Boolean)
  .toSorted();
for (const file of files) {
  const source = readFileSync(resolve(root, file), 'utf8');
  digest
    .update(file)
    .update('\0')
    .update(file === 'pnpm-workspace.yaml' ? nativeWorkspaceConfig(source) : source)
    .update('\0');
}
writeFileSync(
  output,
  `${JSON.stringify({
    version: exp.version,
    fingerprint: fingerprint.hash,
    nativeBuildDigest: digest.digest('hex'),
  })}\n`,
);
