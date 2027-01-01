/** 기기나 네트워크를 사용하지 않고 수집 대상과 개발 환경을 구분하는 경계를 검증합니다. */
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import {
  bundleId,
  parseOptions,
  verifyEnvironment,
  type Options,
  type PreflightPhase,
} from './collector-preflight.ts';

const command = vi.hoisted(() => vi.fn<(name: string, args: string[]) => string>());
vi.mock('node:child_process', () => ({ execFileSync: command }));

const options: Options = {
  device: '01234567-89AB-CDEF-0123-456789ABCDEF',
  scenario: 'home-ready',
  port: 8246,
};
const args = ['--device', options.device, '--scenario', options.scenario, '--metro-port', '8246'];

describe('단일 실행 인자', () => {
  it('지정한 기기와 두 시나리오, 허용 범위의 양 끝 포트를 받는다', () => {
    expect(parseOptions(args)).toEqual(options);
    for (const port of [1024, 65535]) {
      expect(
        parseOptions([
          '--device',
          options.device,
          '--scenario',
          'login-ready',
          '--metro-port',
          String(port),
        ]),
      ).toEqual({ ...options, scenario: 'login-ready', port });
    }
  });

  it.each([
    ['누락', args.slice(0, 4)],
    ['초과', [...args, '--other']],
    ['잘못된 키', args.with(0, '--other')],
    ['자동 기기 선택', args.with(1, 'booted')],
    ['미지원 시나리오', args.with(3, 'home-relaunch')],
    ['예약 포트', args.with(5, '1023')],
    ['상한 초과', args.with(5, '65536')],
    ['지수 표기', args.with(5, '1e4')],
  ] as const)('%s 인자를 거부한다', (_, invalid) => {
    expect(() => parseOptions([...invalid])).toThrow(/사용법|시뮬레이터/u);
  });
});

const api = 'https://dev.example.test';
const web = 'https://yapp-plus-web-dev.yappplus-official.workers.dev';
const mobile = fileURLToPath(new URL('../../', import.meta.url));

function setup(mismatch = '') {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'collector-preflight-')));
  onTestFinished(() => rmSync(root, { recursive: true, force: true }));
  const cache = join(root, 'Library', 'Caches');
  mkdirSync(cache, { recursive: true });
  mkdirSync(join(root, 'EXConstants.bundle'));
  const extra = {
    appVariant: 'dev',
    apiBaseUrl:
      mismatch === 'production'
        ? 'https://44nk4mnqi7.execute-api.ap-northeast-2.amazonaws.com'
        : api,
    mobileWebUrl: web,
  };
  writeFileSync(join(root, 'EXConstants.bundle/app.config'), JSON.stringify({ extra }));

  command.mockImplementation((name, argv) => {
    if (name === 'xcrun' && argv[1] === 'list') {
      const device = { udid: options.device, state: mismatch === 'device' ? 'Shutdown' : 'Booted' };
      return JSON.stringify({ devices: { ios: [device] } });
    }
    if (name === 'xcrun' && argv[1] === 'get_app_container') {
      if (mismatch === 'app') {
        throw new Error('앱이 설치되지 않았습니다.');
      }
      return root;
    }
    if (name === 'doppler') {
      let value = api;
      if (mismatch === 'api') {
        value = 'https://other.example.test';
      } else if (mismatch === 'production') {
        value = 'https://44nk4mnqi7.execute-api.ap-northeast-2.amazonaws.com';
      }
      return JSON.stringify({ api: value, web });
    }
    if (name === 'maestro' && argv[0] === '--version') {
      return '2.14.0';
    }
    throw new Error('예상하지 않은 외부 명령입니다.');
  });
  const host = mismatch === 'asset' ? 'other.example.test' : 'localhost';
  const manifest = {
    launchAsset: { url: `http://${host}:${options.port}/bundle` },
    extra: {
      expoClient: {
        ios: { bundleIdentifier: bundleId },
        extra:
          mismatch === 'metroApi' ? { ...extra, apiBaseUrl: 'https://other.example.test' } : extra,
        _internal: { projectRoot: mismatch === 'project' ? root : mobile },
      },
    },
  };
  const request = vi.fn<typeof fetch>(() => Promise.resolve(Response.json(manifest)));
  vi.stubGlobal('fetch', request);
  const phase = vi.fn<(value: PreflightPhase) => void>();
  return { cache, phase, request };
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  command.mockReset();
});

describe('단일 실행 사전 검증', () => {
  it('모든 조건을 확인한 경우 전용 캐시 경로를 반환한다', async () => {
    const { cache, phase, request } = setup();
    // 수집기 셸 변수는 이미 실행 중인 Metro 설정을 증명하지 않습니다.
    vi.stubEnv('EXPO_PUBLIC_PERF_TEST', 'false');
    await expect(verifyEnvironment(options, phase)).resolves.toBe(cache);
    expect(phase).toHaveBeenLastCalledWith('cache');
    expect(request).toHaveBeenCalledWith(
      'http://localhost:8246/',
      expect.objectContaining({ redirect: 'error' }),
    );
  });

  it.each([
    ['device', 'device', '실행 중인 테스트 Simulator'],
    ['app', 'app', '앱이 설치되지 않았습니다'],
    ['api', 'development', '설치된 앱과 개발 환경'],
    ['production', 'development', '설치된 앱과 개발 환경'],
    ['project', 'metro', '현재 작업 공간의 Dev Metro'],
    ['asset', 'metro', 'Metro 번들 출처'],
    ['metroApi', 'metroConfig', 'Metro의 개발 설정'],
  ] as const)('%s 불일치 시 %s 단계에서 중단한다', async (mismatch, expected, message) => {
    const { phase } = setup(mismatch);
    await expect(verifyEnvironment(options, phase)).rejects.toThrow(message);
    expect(phase).toHaveBeenLastCalledWith(expected);
    expect(phase).not.toHaveBeenCalledWith('maestro');
  });
});
