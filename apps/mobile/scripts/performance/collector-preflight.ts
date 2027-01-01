/** 앱 실행 전에 입력과 설치된 Dev 앱·Metro·도구의 일치 여부를 확인합니다. */
import { execFileSync } from 'node:child_process';
import { readFileSync, realpathSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');
const mobileRoot = join(root, 'apps/mobile');
/** 사전 검증과 실행·종료에서 동일한 Dev 앱을 지정합니다. */
export const bundleId = 'org.yapp.yappplus.dev';
const devWebOrigin = 'https://yapp-plus-web-dev.yappplus-official.workers.dev';
const productionApiOrigin = 'https://44nk4mnqi7.execute-api.ap-northeast-2.amazonaws.com';

/** 외부 명령 원문 대신 호출자에게 알릴 검증 단계입니다. */
export type PreflightPhase =
  | 'development'
  | 'device'
  | 'app'
  | 'metro'
  | 'metroConfig'
  | 'maestro'
  | 'cache';

/** 대상 기기와 시나리오, 로컬 Metro 포트만 명시적으로 지정합니다. */
export type Options = { device: string; scenario: 'login-ready' | 'home-ready'; port: number };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** 정해진 인자 순서와 UDID, 지원 시나리오 및 포트 범위를 검사합니다. */
export function parseOptions(args: string[]): Options {
  if (
    args.length !== 6 ||
    args[0] !== '--device' ||
    args[2] !== '--scenario' ||
    args[4] !== '--metro-port'
  ) {
    throw new Error(
      '사용법: --device <UDID> --scenario <login-ready|home-ready> --metro-port <포트>',
    );
  }
  const [, device, , scenario, , portText] = args;
  const port = Number(portText);
  if (
    !device ||
    !/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/iu.test(device) ||
    (scenario !== 'login-ready' && scenario !== 'home-ready') ||
    !portText ||
    !/^\d+$/u.test(portText) ||
    port < 1024 ||
    port > 65535
  ) {
    throw new Error('시뮬레이터, 시나리오와 Metro 포트를 확인하세요.');
  }
  return { device, scenario, port };
}

function command(commandName: string, args: string[]): string {
  return execFileSync(commandName, args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    timeout: 30_000,
  }).trim();
}

/** 진단 대상과 개발 설정이 일치하지 않으면 앱을 중지하기 전에 중단합니다. */
export async function verifyEnvironment(
  options: Options,
  setPhase: (phase: PreflightPhase) => void,
): Promise<string> {
  setPhase('development');
  if (process.env.EXPO_PUBLIC_PERF_TEST !== 'true') {
    throw new Error('개발 진단 옵션을 확인하세요.');
  }
  setPhase('device');
  const list: unknown = JSON.parse(
    command('xcrun', ['simctl', 'list', 'devices', 'booted', '--json']),
  );
  if (
    !isRecord(list) ||
    !isRecord(list.devices) ||
    !Object.values(list.devices).some(
      (devices) =>
        Array.isArray(devices) &&
        devices.some(
          (device: unknown) =>
            isRecord(device) && device.udid === options.device && device.state === 'Booted',
        ),
    )
  ) {
    throw new Error('실행 중인 테스트 Simulator를 확인하세요.');
  }
  setPhase('app');
  const app = command('xcrun', ['simctl', 'get_app_container', options.device, bundleId, 'app']);
  if (
    command('plutil', [
      '-extract',
      'CFBundleIdentifier',
      'raw',
      '-o',
      '-',
      join(app, 'Info.plist'),
    ]) !== bundleId
  ) {
    throw new Error('설치된 Dev 앱을 확인하세요.');
  }
  const installed: unknown = JSON.parse(
    readFileSync(join(app, 'EXConstants.bundle/app.config'), 'utf8'),
  );
  setPhase('development');
  const development: unknown = JSON.parse(
    command('doppler', [
      'run',
      '--project',
      'yapp-plus',
      '--config',
      'dev',
      '--only-secrets',
      'API_BASE_URL,MOBILE_WEB_URL',
      '--',
      process.execPath,
      '-e',
      'process.stdout.write(JSON.stringify({api:process.env.API_BASE_URL,web:process.env.MOBILE_WEB_URL}))',
    ]),
  );
  if (
    !isRecord(installed) ||
    !isRecord(installed.extra) ||
    !isRecord(development) ||
    typeof development.api !== 'string' ||
    typeof development.web !== 'string' ||
    new URL(development.web).origin !== devWebOrigin ||
    new URL(development.api).origin === productionApiOrigin ||
    installed.extra.appVariant !== 'dev' ||
    installed.extra.apiBaseUrl !== development.api ||
    installed.extra.mobileWebUrl !== development.web
  ) {
    throw new Error('설치된 앱과 개발 환경을 확인하세요.');
  }
  setPhase('metro');
  const response = await fetch(`http://localhost:${options.port}/`, {
    headers: { 'Expo-Platform': 'ios', Accept: 'application/expo+json' },
    redirect: 'error',
    signal: AbortSignal.timeout(30_000),
  });
  const manifest: unknown = await response.json();
  if (
    !response.ok ||
    !isRecord(manifest) ||
    !isRecord(manifest.launchAsset) ||
    typeof manifest.launchAsset.url !== 'string' ||
    !isRecord(manifest.extra) ||
    !isRecord(manifest.extra.expoClient)
  ) {
    throw new Error('Metro 설정을 확인하세요.');
  }
  const asset = new URL(manifest.launchAsset.url);
  if (
    asset.protocol !== 'http:' ||
    !['localhost', '127.0.0.1'].includes(asset.hostname) ||
    asset.port !== String(options.port) ||
    asset.username ||
    asset.password
  ) {
    throw new Error('Metro 번들 출처를 확인하세요.');
  }
  const config = manifest.extra.expoClient;
  const internal: unknown = Reflect.get(config, '_internal');
  if (
    !isRecord(config.ios) ||
    config.ios.bundleIdentifier !== bundleId ||
    !isRecord(config.extra) ||
    !isRecord(internal) ||
    typeof internal.projectRoot !== 'string' ||
    realpathSync(internal.projectRoot) !== realpathSync(mobileRoot)
  ) {
    throw new Error('현재 작업 공간의 Dev Metro를 확인하세요.');
  }
  setPhase('metroConfig');
  if (
    config.extra.appVariant !== 'dev' ||
    config.extra.apiBaseUrl !== development.api ||
    config.extra.mobileWebUrl !== development.web
  ) {
    throw new Error('Metro의 개발 설정을 확인하세요.');
  }
  setPhase('maestro');
  command('maestro', ['--version']);
  setPhase('cache');
  const container = realpathSync(
    command('xcrun', ['simctl', 'get_app_container', options.device, bundleId, 'data']),
  );
  const cache = join(container, 'Library', 'Caches');
  if (realpathSync(cache) !== cache) {
    throw new Error('계측 파일의 캐시 경로를 확인하세요.');
  }
  return cache;
}
