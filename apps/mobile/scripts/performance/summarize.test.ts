/** 실제 명령으로 유효한 결과만 집계하는지 확인합니다. */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { expect, it } from 'vitest';

it('기록을 검증해 실패·누락과 유효 표본을 집계하고 원문은 출력하지 않는다', () => {
  const directory = mkdtempSync(join(tmpdir(), 'yapp-startup-summary-'));
  try {
    const file = join(directory, 'records.jsonl');
    const valid = {
      sequence: 1,
      screen: 'passed',
      measurementStatus: 'received',
      measurement: {
        version: 1,
        timings: [{ name: 'home.ready.duration', durationMs: 80, attempt: 'initial' }],
        statuses: [],
      },
      secret: 'private-data',
    };
    const missing = {
      sequence: 2,
      screen: 'failed',
      measurementStatus: 'missing',
      measurement: null,
    };
    writeFileSync(file, `${JSON.stringify(valid)}\n${JSON.stringify(missing)}\n`);
    const command = join(process.cwd(), 'scripts/performance/summarize.ts');
    const result = spawnSync(process.execPath, [command, 'home-relaunch', file], {
      encoding: 'utf8',
    });
    expect(result.status).toBe(0);
    expect(result.stdout).not.toContain('private-data');
    const summary: unknown = JSON.parse(result.stdout);
    expect(summary).toMatchObject({ attempted: 2, screenFailed: 1, received: 1, missing: 1 });
    expect(summary).toMatchObject({
      stats: expect.arrayContaining([
        expect.objectContaining({
          name: 'home.ready.duration',
          attempt: 'initial',
          count: 1,
          p50: 80,
        }),
      ]) as unknown,
    });

    writeFileSync(
      file,
      `${JSON.stringify(valid)}\n${JSON.stringify({ ...valid, sequence: 3, measurementStatus: 'missing' })}`,
    );
    const invalid = spawnSync(process.execPath, [command, 'home-relaunch', file], {
      encoding: 'utf8',
    });
    expect(invalid.status).toBe(1);
    expect(invalid.stderr).not.toContain('private-data');
    expect(invalid.stdout).toBe('');

    writeFileSync(file, `${JSON.stringify(valid)}\n${JSON.stringify(valid)}`);
    const duplicate = spawnSync(process.execPath, [command, 'home-relaunch', file], {
      encoding: 'utf8',
    });
    expect(duplicate.status).toBe(1);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
