/** 임시 Maestro 기록에서 확인된 단일 실패만 고정 단계로 변환하는지 검증합니다. */
import { mkdir, mkdtemp, rename, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { readFailedScreenStep } from './screen-diagnostic.ts';

let root: string;
let debug: string;
let session: string;
let flow: string;
let commands: string;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'screen-diagnostic-'));
  debug = join(root, 'debug');
  session = join(debug, '2026-12-24_123456');
  flow = join(session, 'home-ready');
  commands = join(flow, 'commands.json');
  await mkdir(flow, { recursive: true });
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

function failed(command: unknown) {
  return { command, metadata: { status: 'FAILED', error: 'secret-error' } };
}

function assertion(direction: string, textRegex: string) {
  return { assertConditionCommand: { condition: { [direction]: { textRegex } } } };
}

const stop = failed({ stopAppCommand: {} });
const open = failed({ openLinkCommand: { link: 'secret-link' } });

it.each([
  ['stop', stop],
  ['open', open],
  ['home_ready', failed(assertion('visible', '전체 세션 확인하기'))],
  ['login_ready', failed(assertion('visible', '구글로 계속하기'))],
  ['apple_button', failed(assertion('visible', '애플로 계속하기'))],
  ['unexpected_login', failed(assertion('notVisible', '구글로 계속하기'))],
  ['error_alert', failed(assertion('notVisible', '앗, 오류가 발생했어요!'))],
  [
    'network_error',
    failed(assertion('notVisible', '네트워크 상태를 확인하고 다시 시도해 주세요.')),
  ],
  ['unknown', failed(assertion('visible', '앗, 오류가 발생했어요!'))],
  ['unknown', failed(assertion('visible', '전체 세션 확인하기 secret'))],
  ['unknown', failed({ openLinkCommand: {}, stopAppCommand: {} })],
])('실패 명령에서 고정 단계 %s만 반환한다', async (expected, entry) => {
  await writeFile(
    commands,
    JSON.stringify([{ command: {}, metadata: { status: 'COMPLETED' } }, entry]),
  );
  expect(await readFailedScreenStep(debug)).toBe(expected);
});

it('기록이 없거나 손상되었거나 실패 명령이 하나로 특정되지 않으면 단계를 추측하지 않는다', async () => {
  expect(await readFailedScreenStep(debug)).toBe('unknown');
  for (const raw of [
    '{',
    '{}',
    '[]',
    JSON.stringify([stop, open]),
    JSON.stringify([null, stop]),
    JSON.stringify([{ command: open.command, metadata: { status: 'COMPLETED', error: 'FAILED' } }]),
  ]) {
    await writeFile(commands, raw);
    expect(await readFailedScreenStep(debug)).toBe('unknown');
  }
});

it('세션이나 Flow 후보가 여러 개이거나 날짜 형식이 다르면 거부한다', async () => {
  await writeFile(commands, JSON.stringify([stop]));
  const other = join(debug, '2026-12-24_123457');
  await mkdir(other);
  expect(await readFailedScreenStep(debug)).toBe('unknown');
  await rename(other, join(session, 'other'));
  expect(await readFailedScreenStep(debug)).toBe('unknown');
  await rename(join(session, 'other'), join(root, 'other'));
  await rename(session, join(debug, 'secret'));
  expect(await readFailedScreenStep(debug)).toBe('unknown');
});

it.each(['debug', 'session', 'flow', 'commands'] as const)(
  '%s 경로의 링크를 따라가지 않는다',
  async (name) => {
    await writeFile(commands, JSON.stringify([stop]));
    const path = { debug, session, flow, commands }[name];
    const target = join(root, 'outside');
    await rename(path, target);
    await symlink(target, path);
    expect(await readFailedScreenStep(debug)).toBe('unknown');
  },
);

it('유효한 JSON도 1 MiB를 넘으면 거부한다', async () => {
  const raw = JSON.stringify([open]).padEnd(1024 * 1024);
  await writeFile(commands, raw);
  expect(await readFailedScreenStep(debug)).toBe('open');
  await writeFile(commands, `${raw} `);
  expect(await readFailedScreenStep(debug)).toBe('unknown');
});
