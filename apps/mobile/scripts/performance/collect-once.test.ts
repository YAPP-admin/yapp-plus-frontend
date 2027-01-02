/** 실제 CLI 경계에서 Dev 환경 확인과 단일 결과 보존을 검증합니다. */
import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  watch,
  writeFileSync,
} from 'node:fs';
import { createServer, type Server } from 'node:http';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { parseTrial } from './results';

const source = dirname(fileURLToPath(import.meta.url));
const repository = resolve(source, '../../../..');
const device = '01234567-89AB-CDEF-0123-456789ABCDEF';
const bundleId = 'org.yapp.yappplus.dev';
const api = 'https://dev-api.example.test/secret-api-fixture';
const web = 'https://yapp-plus-web-dev.yappplus-official.workers.dev';
const measurementName = 'yapp-startup-measurement.json';
type Mismatch = 'none' | 'api' | 'project' | 'asset';

function executable(directory: string, name: string, script: string): void {
  const file = join(directory, name);
  writeFileSync(file, '#!/bin/sh\nexec "$YAP_FAKE_NODE" "$0.cjs" "$@"\n', { mode: 0o700 });
  writeFileSync(`${file}.cjs`, script);
}

async function setup(mismatch: Mismatch = 'none') {
  const tempRoot = join(repository, '.context', 'tmp');
  mkdirSync(tempRoot, { recursive: true });
  const directory = realpathSync(mkdtempSync(join(tempRoot, 'collect-once-test-')));
  const project = join(directory, 'project');
  const mobile = join(project, 'apps', 'mobile');
  const scripts = join(mobile, 'scripts', 'performance');
  const flows = join(mobile, '.maestro');
  const app = join(directory, 'app');
  const data = join(directory, 'data');
  const cache = join(data, 'Library', 'Caches');
  const bin = join(directory, 'bin');
  const trace = join(directory, 'trace.txt');
  const release = join(directory, 'release');
  writeFileSync(release, '');
  const foreign = join(directory, 'other-project');
  for (const path of [scripts, flows, join(app, 'EXConstants.bundle'), cache, bin, foreign]) {
    mkdirSync(path, { recursive: true });
  }
  for (const name of [
    'collect-once.ts',
    'collector-preflight.ts',
    'capture-file.ts',
    'collect-trial.ts',
    'screen-diagnostic.ts',
    'results.ts',
  ]) {
    copyFileSync(join(source, name), join(scripts, name));
  }
  for (const name of ['home-ready.yml', 'login-ready.yml']) {
    copyFileSync(join(source, '..', '..', '.maestro', name), join(flows, name));
  }
  writeFileSync(
    join(app, 'EXConstants.bundle', 'app.config'),
    JSON.stringify({ extra: { appVariant: 'dev', apiBaseUrl: api, mobileWebUrl: web } }),
  );
  writeFileSync(join(cache, measurementName), 'old-secret-measurement');
  writeFileSync(join(cache, 'keep.txt'), '사용자 캐시 보존');
  writeFileSync(join(data, 'session.txt'), '사용자 세션 보존');

  executable(
    bin,
    'xcrun',
    `const fs = require('node:fs');
const a = process.argv.slice(2);
if (a[0] !== 'simctl') process.exit(2);
if (a[1] === 'list') console.log(JSON.stringify({devices:{ios:[{udid:process.env.YAP_FAKE_DEVICE,state:'Booted'}]}}));
else if (a[1] === 'get_app_container') console.log(a[4] === 'app' ? process.env.YAP_FAKE_APP : process.env.YAP_FAKE_DATA);
else if (a[1] === 'terminate') {
  if (process.env.YAP_FAKE_INTERRUPT_STOP === 'true') {
    const watcher = fs.watch(process.env.YAP_FAKE_RELEASE, () => watcher.close());
  }
  fs.appendFileSync(process.env.YAP_FAKE_TRACE, 'stop\\n');
}
else process.exit(2);
`,
  );
  executable(
    bin,
    'doppler',
    `console.log(JSON.stringify({api:process.env.YAP_FAKE_API,web:process.env.YAP_FAKE_WEB}));\n`,
  );
  executable(
    bin,
    'maestro',
    `const fs = require('node:fs');
const path = require('node:path');
if (process.argv.includes('--version')) { console.log('2.14.0'); process.exit(0); }
const a = process.argv.slice(2);
if (a[0] !== '--device' || a[1] !== process.env.YAP_FAKE_DEVICE || !fs.existsSync(a[a.length - 1])) process.exit(2);
fs.appendFileSync(process.env.YAP_FAKE_TRACE, 'screen\\n');
const file = path.join(process.env.YAP_FAKE_DATA, 'Library', 'Caches', ${JSON.stringify(measurementName)});
if (fs.existsSync(file)) { fs.appendFileSync(process.env.YAP_FAKE_TRACE, 'stale\\n'); process.exit(3); }
fs.writeFileSync(file, JSON.stringify({version:1, account:'secret-account-fixture', timings:[
  {name:'webview.start_delay',durationMs:12,attempt:'initial',token:'secret-token-fixture'},
  {name:'home.ready.duration',durationMs:34,attempt:'initial'}
],statuses:[]}));
if (process.env.YAP_FAKE_INTERRUPT === 'true') {
  if (process.env.YAP_FAKE_DIRTY_LOCK === 'true') {
    fs.writeFileSync(path.join(path.dirname(file), 'yapp-startup-collector.lock', 'entry'), 'x');
  }
  let terminating = false;
  const watcher = fs.watch(process.env.YAP_FAKE_RELEASE, () => {
    if (!terminating) return;
    watcher.close();
    fs.appendFileSync(process.env.YAP_FAKE_TRACE, 'child-exit\\n');
    process.exit(0);
  });
  process.once('SIGTERM', () => {
    terminating = true;
    fs.appendFileSync(process.env.YAP_FAKE_TRACE, 'child-term\\n');
  });
  fs.appendFileSync(process.env.YAP_FAKE_TRACE, 'child-ready\\n');
} else {
  console.log('secret-screen-output'); console.error('secret-screen-error');
  if (process.env.YAP_FAKE_SCREEN_FAIL === 'true') {
    const output = a[a.indexOf('--test-output-dir') + 1];
    const flow = path.join(output, '2026-12-24_123456', 'home-ready');
    fs.mkdirSync(flow, {recursive:true});
    fs.writeFileSync(path.join(flow, 'commands.json'), JSON.stringify([{
      metadata:{status:'FAILED',account:'secret-account-fixture'},
      command:{assertConditionCommand:{condition:{visible:{textRegex:'전체 세션 확인하기'}}}},
    }]));
  }
  process.exit(process.env.YAP_FAKE_SCREEN_FAIL === 'true' ? 1 : 0);
}
`,
  );

  let port = 0;
  const server = createServer((_request, response) => {
    response.writeHead(200, { 'content-type': 'application/json' });
    response.end(
      JSON.stringify({
        launchAsset: {
          url: `http://${mismatch === 'asset' ? 'foreign.example.test' : 'localhost'}:${port}/bundle`,
        },
        extra: {
          expoClient: {
            ios: { bundleIdentifier: bundleId },
            extra: {
              appVariant: 'dev',
              apiBaseUrl: mismatch === 'api' ? 'https://wrong.example.test' : api,
              mobileWebUrl: web,
            },
            _internal: { projectRoot: mismatch === 'project' ? foreign : mobile },
          },
        },
      }),
    );
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') {
    throw new Error('테스트 서버 포트를 확인하세요.');
  }
  port = address.port;

  return {
    directory,
    project,
    cache,
    data,
    trace,
    release,
    bin,
    port,
    server,
  };
}

async function cleanup(server: Server, directory: string): Promise<void> {
  server.closeAllConnections();
  await new Promise<void>((resolveClose, rejectClose) => {
    server.close((error) => (error ? rejectClose(error) : resolveClose()));
  });
  rmSync(directory, { recursive: true, force: true });
}

function waitForTrace(child: ChildProcess, path: string, marker: string): Promise<boolean> {
  return new Promise((resolveTrace) => {
    const deadline = AbortSignal.timeout(10_000);
    const watcher = watch(dirname(path), check);
    let settled = false;

    function finish(received: boolean) {
      if (settled) {
        return;
      }
      settled = true;
      watcher.close();
      deadline.removeEventListener('abort', stop);
      child.off('exit', stop);
      resolveTrace(received);
    }

    function stop() {
      finish(false);
    }

    function check() {
      if (existsSync(path) && readFileSync(path, 'utf8').includes(marker)) {
        finish(true);
      }
    }

    watcher.once('error', stop);
    deadline.addEventListener('abort', stop, { once: true });
    child.once('exit', stop);
    if (child.exitCode !== null || child.signalCode !== null) {
      stop();
    } else {
      check();
    }
  });
}

async function run(
  fixture: Awaited<ReturnType<typeof setup>>,
  screenFail = false,
  interrupt = false,
  dirtyLock = false,
  interruptStop = false,
) {
  const command = join(
    fixture.project,
    'apps',
    'mobile',
    'scripts',
    'performance',
    'collect-once.ts',
  );
  const child = spawn(
    process.execPath,
    [
      '--disable-warning=MODULE_TYPELESS_PACKAGE_JSON',
      command,
      '--device',
      device,
      '--scenario',
      'home-ready',
      '--metro-port',
      String(fixture.port),
    ],
    {
      cwd: fixture.project,
      env: {
        NODE_ENV: 'test',
        PATH: fixture.bin,
        NODE_OPTIONS: '--dns-result-order=ipv4first',
        EXPO_PUBLIC_PERF_TEST: 'true',
        YAP_FAKE_NODE: process.execPath,
        YAP_FAKE_DEVICE: device,
        YAP_FAKE_APP: join(fixture.directory, 'app'),
        YAP_FAKE_DATA: fixture.data,
        YAP_FAKE_TRACE: fixture.trace,
        YAP_FAKE_RELEASE: fixture.release,
        YAP_FAKE_API: api,
        YAP_FAKE_WEB: web,
        YAP_FAKE_SCREEN_FAIL: String(screenFail),
        YAP_FAKE_INTERRUPT: String(interrupt),
        YAP_FAKE_DIRTY_LOCK: String(dirtyLock),
        YAP_FAKE_INTERRUPT_STOP: String(interruptStop),
      },
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 30_000,
    },
  );
  let stdout = '';
  let stderr = '';
  child.stdout.setEncoding('utf8');
  child.stderr.setEncoding('utf8');
  child.stdout.on('data', (chunk: string) => {
    stdout += chunk;
  });
  child.stderr.on('data', (chunk: string) => {
    stderr += chunk;
  });
  const exited = new Promise<number | null>((resolveExit, rejectExit) => {
    child.once('error', rejectExit);
    child.once('close', resolveExit);
  });
  let interruptionError: string | undefined;
  if (interruptStop || interrupt) {
    try {
      const readyMarker = interruptStop ? 'stop\n' : 'child-ready\n';

      if (!(await waitForTrace(child, fixture.trace, readyMarker)) || !child.kill('SIGINT')) {
        interruptionError = '앱 종료 또는 화면 실행 중 중단 신호를 전달하지 못했습니다.';
      } else if (
        interrupt &&
        (!(await waitForTrace(child, fixture.trace, 'child-term\n')) || !child.kill('SIGINT'))
      ) {
        interruptionError = '화면 종료 중 두 번째 중단 신호를 전달하지 못했습니다.';
      }
    } finally {
      writeFileSync(fixture.release, 'release');
    }
  }

  const code = await exited;
  if (interruptionError) {
    throw new Error(interruptionError);
  }

  return { code, stdout, stderr };
}

function record(fixture: Awaited<ReturnType<typeof setup>>): unknown {
  const output = join(fixture.project, '.context', 'tmp', 'performance');
  const directories = readdirSync(output, { withFileTypes: true }).filter((entry) =>
    entry.isDirectory(),
  );
  expect(directories).toHaveLength(1);
  const name = directories[0]?.name;
  if (!name) {
    throw new Error('테스트 결과 디렉터리가 없습니다.');
  }
  const lines = readFileSync(join(output, name, 'results.jsonl'), 'utf8')
    .trim()
    .split('\n');
  expect(lines).toHaveLength(1);
  const value: unknown = JSON.parse(lines[0] ?? '');
  return value;
}

describe('단일 수집 CLI 경계', () => {
  it('고정 계측 파일만 교체하고 비식별 단일 결과를 저장한다', async () => {
    const fixture = await setup();
    try {
      const result = await run(fixture);
      expect(result.code).toBe(0);
      expect(result.stderr).not.toContain(fixture.directory);
      expect(result.stderr).not.toContain('MODULE_TYPELESS_PACKAGE_JSON');
      expect(readFileSync(fixture.trace, 'utf8')).toBe('stop\nscreen\n');
      expect(readFileSync(join(fixture.cache, 'keep.txt'), 'utf8')).toBe('사용자 캐시 보존');
      expect(readFileSync(join(fixture.data, 'session.txt'), 'utf8')).toBe('사용자 세션 보존');
      expect(existsSync(join(fixture.cache, 'yapp-startup-collector.lock'))).toBe(false);
      const value = record(fixture);
      expect(value).toMatchObject({
        sequence: 1,
        screen: 'passed',
        measurementStatus: 'received',
        measurement: {
          timings: [
            { name: 'webview.start_delay', durationMs: 12, attempt: 'initial' },
            { name: 'home.ready.duration', durationMs: 34, attempt: 'initial' },
          ],
        },
      });
      expect(parseTrial(value)).toEqual(value);
      expect(`${result.stdout}\n${result.stderr}\n${JSON.stringify(value)}`).not.toContain(
        'secret-',
      );
    } finally {
      await cleanup(fixture.server, fixture.directory);
    }
  }, 30_000);

  it.each(['api', 'project', 'asset'] as const)(
    '%s 불일치는 앱 종료와 기존 계측 삭제 전에 거부한다',
    async (mismatch) => {
      const fixture = await setup(mismatch);
      try {
        const result = await run(fixture);
        expect(result.code).toBe(1);
        expect(result.stderr).toContain(mismatch === 'api' ? '개발 설정' : 'Metro');
        expect(existsSync(fixture.trace)).toBe(false);
        expect(readFileSync(join(fixture.cache, measurementName), 'utf8')).toBe(
          'old-secret-measurement',
        );
        expect(readFileSync(join(fixture.cache, 'keep.txt'), 'utf8')).toBe('사용자 캐시 보존');
        expect(`${result.stdout}\n${result.stderr}`).not.toContain('secret-');
        expect(`${result.stdout}\n${result.stderr}`).not.toContain(api);
        expect(`${result.stdout}\n${result.stderr}`).not.toContain(fixture.directory);
      } finally {
        await cleanup(fixture.server, fixture.directory);
      }
    },
    30_000,
  );

  it('기존 수집 잠금이 있으면 앱을 종료하지 않고 기존 데이터를 보존한다', async () => {
    const fixture = await setup();
    try {
      const lock = join(fixture.cache, 'yapp-startup-collector.lock');
      mkdirSync(lock);
      const result = await run(fixture);
      expect(result.code).toBe(1);
      expect(result.stderr).toContain('잠금');
      expect(existsSync(fixture.trace)).toBe(false);
      expect(existsSync(lock)).toBe(true);
      expect(readFileSync(join(fixture.cache, measurementName), 'utf8')).toBe(
        'old-secret-measurement',
      );
      expect(readFileSync(join(fixture.cache, 'keep.txt'), 'utf8')).toBe('사용자 캐시 보존');
      expect(readFileSync(join(fixture.data, 'session.txt'), 'utf8')).toBe('사용자 세션 보존');
      expect(`${result.stdout}\n${result.stderr}`).not.toContain('secret-');
      expect(`${result.stdout}\n${result.stderr}`).not.toContain(api);
      expect(`${result.stdout}\n${result.stderr}`).not.toContain(fixture.directory);
    } finally {
      await cleanup(fixture.server, fixture.directory);
    }
  }, 30_000);

  it('앱 종료 중 SIGINT를 받으면 이전 계측을 유지하고 화면을 실행하지 않는다', async () => {
    const fixture = await setup();
    try {
      const result = await run(fixture, false, false, false, true);
      expect(result.code).toBe(130);
      expect(readFileSync(fixture.trace, 'utf8')).toBe('stop\n');
      expect(readFileSync(join(fixture.cache, measurementName), 'utf8')).toBe(
        'old-secret-measurement',
      );
      expect(readFileSync(join(fixture.cache, 'keep.txt'), 'utf8')).toBe('사용자 캐시 보존');
      expect(readFileSync(join(fixture.data, 'session.txt'), 'utf8')).toBe('사용자 세션 보존');
      expect(existsSync(join(fixture.cache, 'yapp-startup-collector.lock'))).toBe(false);
      const temporary = join(fixture.project, '.context', 'tmp');
      expect(readdirSync(temporary).filter((name) => name.startsWith('maestro-trial-'))).toEqual(
        [],
      );
      expect(`${result.stdout}\n${result.stderr}`).not.toContain('secret-');
    } finally {
      await cleanup(fixture.server, fixture.directory);
    }
  }, 30_000);

  it.each([false, true])(
    '화면 실행 중 SIGINT를 받으면 결과를 보존한다 (정리 실패: %s)',
    async (dirtyLock) => {
      const fixture = await setup();
      try {
        const result = await run(fixture, false, true, dirtyLock);
        expect(result.code).toBe(130);
        expect(readFileSync(fixture.trace, 'utf8')).toBe(
          'stop\nscreen\nchild-ready\nchild-term\nchild-exit\n',
        );
        expect(existsSync(join(fixture.cache, 'yapp-startup-collector.lock'))).toBe(dirtyLock);
        expect(result.stderr.includes('정리')).toBe(dirtyLock);
        expect(readFileSync(join(fixture.cache, 'keep.txt'), 'utf8')).toBe('사용자 캐시 보존');
        expect(readFileSync(join(fixture.data, 'session.txt'), 'utf8')).toBe('사용자 세션 보존');
        const temporary = join(fixture.project, '.context', 'tmp');
        expect(readdirSync(temporary).filter((name) => name.startsWith('maestro-trial-'))).toEqual(
          [],
        );
        const value = record(fixture);
        expect(value).toMatchObject({
          screen: 'failed',
          screenReason: 'interrupted',
          screenStep: 'unknown',
          measurementStatus: 'received',
        });
        expect(parseTrial(value)).toEqual(value);
        expect(`${result.stdout}\n${result.stderr}\n${JSON.stringify(value)}`).not.toContain(
          'secret-',
        );
      } finally {
        await cleanup(fixture.server, fixture.directory);
      }
    },
    30_000,
  );

  it('화면이 실패해도 수신한 계측을 별도로 보존한다', async () => {
    const fixture = await setup();
    try {
      const result = await run(fixture, true);
      expect(result.code).toBe(1);
      const value = record(fixture);
      expect(value).toMatchObject({
        screen: 'failed',
        screenReason: 'failed',
        screenStep: 'home_ready',
        measurementStatus: 'received',
      });
      expect(parseTrial(value)).toEqual(value);
      expect(`${result.stdout}\n${result.stderr}\n${JSON.stringify(value)}`).not.toContain(
        'secret-',
      );
    } finally {
      await cleanup(fixture.server, fixture.directory);
    }
  }, 30_000);
});
