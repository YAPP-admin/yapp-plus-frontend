/** 전용 파일만 삭제하고 계측 결과의 경계를 검증합니다. */
import { mkdtemp, mkdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import type * as TimersPromises from 'node:timers/promises';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearPreviousMeasurement, readMeasurementFile } from './capture-file.ts';

const waitForNextRead = vi.hoisted(() => vi.fn<(intervalMs: number) => Promise<void>>());
vi.mock('node:timers/promises', async (importOriginal) => ({
  ...(await importOriginal<typeof TimersPromises>()),
  setTimeout: waitForNextRead,
}));

const directories: string[] = [];
const filename = 'yapp-startup-measurement.json';

async function makeDirectory() {
  const path = await mkdtemp(join(tmpdir(), 'yapp-startup-file-'));
  directories.push(path);
  return path;
}

const validMeasurement = {
  version: 1,
  timings: [{ name: 'home.ready.duration', durationMs: 42, attempt: 'initial' }],
  statuses: [],
  secret: 'private-data',
};

beforeEach(() => {
  let elapsed = 0;
  vi.spyOn(performance, 'now').mockImplementation(() => elapsed);
  waitForNextRead.mockReset().mockImplementation((intervalMs) => {
    elapsed += intervalMs;

    return Promise.resolve();
  });
});

afterEach(async () => {
  vi.restoreAllMocks();
  await Promise.all(
    directories.splice(0).map((path) => rm(path, { recursive: true, force: true })),
  );
});

describe('전용 계측 파일', () => {
  it('이전 계측 파일만 삭제하고 다른 파일은 보존하며 없는 파일 삭제를 허용한다', async () => {
    const cache = await makeDirectory();
    await writeFile(join(cache, filename), 'old');
    await writeFile(join(cache, 'other.json'), 'keep');
    await clearPreviousMeasurement(cache);
    await clearPreviousMeasurement(cache);
    expect(await readFile(join(cache, 'other.json'), 'utf8')).toBe('keep');
    expect(await readMeasurementFile(cache, { timeoutMs: 0 })).toEqual({ kind: 'missing' });
  });

  it('전용 경로 삭제 오류를 무시하지 않는다', async () => {
    const cache = await makeDirectory();
    await mkdir(join(cache, filename));
    await expect(clearPreviousMeasurement(cache)).rejects.toThrow(/EISDIR|EPERM/u);
  });

  it('파일이 끝내 없으면 누락이고 잘못된 내용이나 일반 파일이 아니면 무효다', async () => {
    const cache = await makeDirectory();
    expect(await readMeasurementFile(cache, { timeoutMs: 10, intervalMs: 5 })).toEqual({
      kind: 'missing',
    });
    await writeFile(join(cache, filename), '{');
    expect(await readMeasurementFile(cache, { timeoutMs: 10, intervalMs: 5 })).toEqual({
      kind: 'invalid',
    });
    await rm(join(cache, filename));
    await mkdir(join(cache, filename));
    expect(await readMeasurementFile(cache, { timeoutMs: 0 })).toEqual({ kind: 'invalid' });
  });

  it('부분 쓰기가 끝날 때까지 기다리고 허용되지 않은 정보는 반환하지 않는다', async () => {
    const cache = await makeDirectory();
    await writeFile(join(cache, filename), '{');
    waitForNextRead.mockImplementationOnce(() =>
      writeFile(join(cache, filename), JSON.stringify(validMeasurement)),
    );
    const result = await readMeasurementFile(cache, { timeoutMs: 500, intervalMs: 5 });
    expect(waitForNextRead).toHaveBeenCalledExactlyOnceWith(5);
    expect(result).toEqual({
      kind: 'received',
      value: {
        version: 1,
        timings: [{ name: 'home.ready.duration', durationMs: 42, attempt: 'initial' }],
        statuses: [],
      },
    });
    expect(JSON.stringify(result)).not.toContain('private-data');
  });

  it('나중에 생성된 유효한 파일도 받는다', async () => {
    const cache = await makeDirectory();
    waitForNextRead.mockImplementationOnce(() =>
      writeFile(join(cache, filename), JSON.stringify(validMeasurement)),
    );
    const result = await readMeasurementFile(cache, { timeoutMs: 500, intervalMs: 5 });
    expect(waitForNextRead).toHaveBeenCalledExactlyOnceWith(5);
    expect(result.kind).toBe('received');
  });

  it('심볼릭 링크를 따라가지 않고 크기 제한을 넘는 파일도 거부한다', async () => {
    const cache = await makeDirectory();
    const outside = join(cache, 'other.json');
    await writeFile(outside, JSON.stringify(validMeasurement));
    await symlink(outside, join(cache, filename));
    expect(await readMeasurementFile(cache, { timeoutMs: 0 })).toEqual({ kind: 'invalid' });
    await clearPreviousMeasurement(cache);
    expect(await readFile(outside, 'utf8')).toContain('private-data');
    await writeFile(join(cache, filename), 'x'.repeat(128 * 1024 + 1));
    expect(await readMeasurementFile(cache, { timeoutMs: 0 })).toEqual({ kind: 'invalid' });
  });

  it('잘못된 대기 설정으로 무한 대기하지 않는다', async () => {
    const cache = await makeDirectory();
    for (const options of [
      { timeoutMs: Infinity },
      { timeoutMs: -1 },
      { timeoutMs: 60_001 },
      { intervalMs: 0 },
      { intervalMs: NaN },
    ]) {
      await expect(readMeasurementFile(cache, options)).rejects.toThrow(
        '계측 파일 대기 시간을 확인하세요.',
      );
    }
  });
});
