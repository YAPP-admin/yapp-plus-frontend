/** Maestro의 임시 명령 기록에서 실패한 화면 단계만 추출하고 원문은 반환하지 않습니다. */
import { lstat, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { readBoundedJson } from './capture-file.ts';
import type { ScreenStep } from './results.ts';

const sessionName = /^\d{4}-\d{2}-\d{2}_\d{6}$/u;
const commandLimit = 1024 * 1024;
const visibleSteps = new Map<string, ScreenStep>([
  ['전체 세션 확인하기', 'home_ready'],
  ['구글로 계속하기', 'login_ready'],
  ['애플로 계속하기', 'apple_button'],
]);
const hiddenSteps = new Map<string, ScreenStep>([
  ['구글로 계속하기', 'unexpected_login'],
  ['앗, 오류가 발생했어요!', 'error_alert'],
  ['네트워크 상태를 확인하고 다시 시도해 주세요.', 'network_error'],
]);

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function failedScreenStep(entries: unknown): ScreenStep {
  if (!Array.isArray(entries)) {
    return 'unknown';
  }
  let failed: Record<string, unknown> | undefined;
  for (const entry of entries) {
    if (
      !record(entry) ||
      !record(entry.command) ||
      !record(entry.metadata) ||
      typeof entry.metadata.status !== 'string'
    ) {
      return 'unknown';
    }
    if (entry.metadata.status === 'FAILED') {
      if (failed) {
        return 'unknown';
      }
      failed = entry.command;
    }
  }
  if (!failed || Object.keys(failed).length !== 1) {
    return 'unknown';
  }
  if (record(failed.stopAppCommand)) {
    return 'stop';
  }
  if (record(failed.openLinkCommand)) {
    return 'open';
  }
  const assertion = failed.assertConditionCommand;
  if (
    !record(assertion) ||
    !record(assertion.condition) ||
    Object.keys(assertion.condition).length !== 1
  ) {
    return 'unknown';
  }
  const { visible, notVisible } = assertion.condition;
  const selector = visible ?? notVisible;
  if (!record(selector) || typeof selector.textRegex !== 'string') {
    return 'unknown';
  }
  return (visible ? visibleSteps : hiddenSteps).get(selector.textRegex) ?? 'unknown';
}

async function onlyDirectory(parent: string, pattern?: RegExp): Promise<string | undefined> {
  const entries = await readdir(parent, { withFileTypes: true });
  const directories = entries.filter(
    (entry) => entry.isDirectory() && (!pattern || pattern.test(entry.name)),
  );
  const [directory] = directories;
  return directory && directories.length === 1 ? join(parent, directory.name) : undefined;
}

/** Maestro 2.14의 단일 세션·Flow 구조에서만 판정하며 자료가 모호하거나 읽지 못하면 unknown을 반환합니다. */
export async function readFailedScreenStep(debugDirectory: string): Promise<ScreenStep> {
  try {
    if (!(await lstat(debugDirectory)).isDirectory()) {
      return 'unknown';
    }
    const session = await onlyDirectory(debugDirectory, sessionName);
    const flow = session && (await onlyDirectory(session));
    if (!flow) {
      return 'unknown';
    }
    return failedScreenStep(await readBoundedJson(join(flow, 'commands.json'), commandLimit));
  } catch {
    return 'unknown';
  }
}
