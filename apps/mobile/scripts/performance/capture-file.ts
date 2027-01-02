/** 실행 전후 전용 계측 파일만 안전하게 관리합니다. */
import { constants } from 'node:fs';
import { open, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { setTimeout as delay } from 'node:timers/promises';
import type { MeasurementRead } from './collect-trial.ts';
import { parseMeasurement } from './results.ts';

const measurementName = 'yapp-startup-measurement.json';
const maximumBytes = 128 * 1024;
const maximumWaitMs = 60_000;

function isNotFound(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'ENOENT';
}

/** 이전 실행의 전용 계측 파일만 지우며, 그 외 삭제 오류는 실행을 중단합니다. */
export async function clearPreviousMeasurement(cacheDirectory: string): Promise<void> {
  try {
    await unlink(join(cacheDirectory, measurementName));
  } catch (error) {
    if (!isNotFound(error)) {
      throw error;
    }
  }
}

/** 링크와 비일반 파일을 거부하고 크기 제한 안의 JSON만 읽습니다. */
export async function readBoundedJson(path: string, limit: number): Promise<unknown> {
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 1024 * 1024) {
    throw new Error('파일 크기 제한을 확인하세요.');
  }
  // oxlint-disable-next-line no-bitwise -- 링크 차단과 비차단 열기에 OS 플래그를 함께 전달합니다.
  const file = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const stat = await file.stat();
    if (!stat.isFile() || stat.size > limit) {
      throw new Error('파일 형식 또는 크기를 확인하세요.');
    }
    const bytes = Buffer.alloc(limit + 1);
    let used = 0;
    while (used < bytes.length) {
      const { bytesRead } = await file.read(bytes, used, bytes.length - used, used);
      if (bytesRead === 0) {
        break;
      }
      used += bytesRead;
    }
    if (used > limit) {
      throw new Error('파일 크기를 확인하세요.');
    }
    const raw: unknown = JSON.parse(bytes.toString('utf8', 0, used));
    return raw;
  } finally {
    await file.close();
  }
}

async function readOnce(path: string): Promise<MeasurementRead> {
  try {
    const value = parseMeasurement(await readBoundedJson(path, maximumBytes));
    return value ? { kind: 'received', value } : { kind: 'invalid' };
  } catch (error) {
    return { kind: isNotFound(error) ? 'missing' : 'invalid' };
  }
}

/** 비동기 파일 기록이 끝날 때까지 기다리고 허용된 계측값만 반환합니다. */
export async function readMeasurementFile(
  cacheDirectory: string,
  options: { timeoutMs?: number; intervalMs?: number } = {},
): Promise<MeasurementRead> {
  const timeoutMs = options.timeoutMs ?? 5_000;
  const intervalMs = options.intervalMs ?? 250;
  if (
    !Number.isSafeInteger(timeoutMs) ||
    timeoutMs < 0 ||
    timeoutMs > maximumWaitMs ||
    !Number.isSafeInteger(intervalMs) ||
    intervalMs < 1 ||
    intervalMs > maximumWaitMs
  ) {
    throw new Error('계측 파일 대기 시간을 확인하세요.');
  }
  const deadline = performance.now() + timeoutMs;
  let sawInvalid = false;
  while (true) {
    const result = await readOnce(join(cacheDirectory, measurementName));
    if (result.kind === 'received') {
      return result;
    }
    sawInvalid ||= result.kind === 'invalid';
    const remaining = deadline - performance.now();
    if (remaining <= 0) {
      return { kind: sawInvalid ? 'invalid' : 'missing' };
    }
    await delay(Math.min(intervalMs, Math.ceil(remaining)));
  }
}
