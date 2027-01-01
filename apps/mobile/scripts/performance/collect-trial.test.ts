/** 단일 시도의 순서와 화면·계측 결과 보존 경계를 확인합니다. */
import { describe, expect, it, vi } from 'vitest';
import { collectTrial, type MeasurementRead } from './collect-trial';
import { parseTrial, type ScreenReason, type Trial } from './results';

function setup() {
  const calls: string[] = [];
  const dependencies = {
    stopApp: vi.fn<() => Promise<void>>(() => {
      calls.push('stop');
      return Promise.resolve();
    }),
    clearMeasurement: vi.fn<() => Promise<void>>(() => {
      calls.push('clear');
      return Promise.resolve();
    }),
    runScreen: vi.fn<() => Promise<ScreenReason>>(() => {
      calls.push('screen');
      return Promise.resolve('passed');
    }),
    readMeasurement: vi.fn<() => Promise<MeasurementRead>>(() => {
      calls.push('read');
      return Promise.resolve({
        kind: 'received',
        value: {
          version: 1,
          account: 'secret-account',
          timings: [
            {
              name: 'home.ready.duration',
              durationMs: 123,
              attempt: 'initial',
              token: 'secret-token',
            },
          ],
          statuses: [{ stage: 'auth', outcome: 'failure', attempt: 'initial', response: 'secret' }],
        },
      });
    }),
    persist: vi.fn<(trial: Trial) => Promise<void>>((_trial) => {
      calls.push('persist');
      return Promise.resolve();
    }),
  };
  return { calls, dependencies };
}

describe('단일 실행 수집', () => {
  it('이전 계측을 지운 뒤 화면과 새 계측을 확인하고 허용된 값만 한 번 저장한다', async () => {
    const { calls, dependencies } = setup();
    const result = await collectTrial(dependencies);

    expect(calls).toEqual(['stop', 'clear', 'screen', 'read', 'persist']);
    expect(result).toMatchObject({
      sequence: 1,
      screen: 'passed',
      measurementStatus: 'received',
      measurement: {
        version: 1,
        timings: [{ name: 'home.ready.duration', durationMs: 123, attempt: 'initial' }],
        statuses: [{ stage: 'auth', outcome: 'failure', attempt: 'initial' }],
      },
    });
    expect(JSON.stringify(result)).not.toContain('secret');
    expect(parseTrial(result)).toEqual(result);
    expect(dependencies.persist).toHaveBeenCalledExactlyOnceWith(result);
  });

  it.each([
    { screen: 'passed' as const, measurement: { kind: 'missing' as const }, status: 'missing' },
    { screen: 'failed' as const, measurement: { kind: 'invalid' as const }, status: 'invalid' },
  ])(
    '화면 $screen 결과와 계측 $status 결과를 독립적으로 보존한다',
    async ({ screen, measurement, status }) => {
      const { dependencies } = setup();
      dependencies.runScreen.mockResolvedValueOnce(screen);
      dependencies.readMeasurement.mockResolvedValueOnce(measurement);

      const result = await collectTrial(dependencies, 7);

      expect(result).toMatchObject({
        sequence: 7,
        screen,
        measurementStatus: status,
        measurement: null,
      });
      expect(parseTrial(result)).toEqual(result);
      expect(dependencies.persist).toHaveBeenCalledExactlyOnceWith(result);
    },
  );

  it('화면이 실패해도 수신한 계측은 누락으로 바꾸지 않는다', async () => {
    const { dependencies } = setup();
    dependencies.runScreen.mockResolvedValueOnce('failed');

    const result = await collectTrial(dependencies);

    expect(result).toMatchObject({ screen: 'failed', measurementStatus: 'received' });
    expect(result.measurement).not.toBeNull();
    expect(dependencies.persist).toHaveBeenCalledExactlyOnceWith(result);
  });

  it('확인된 화면 실패 단계만 함께 기록한다', async () => {
    const { dependencies } = setup();
    dependencies.runScreen.mockResolvedValueOnce('failed');
    const result = await collectTrial({
      ...dependencies,
      readScreenStep: () => Promise.resolve('home_ready'),
    });

    expect(result).toMatchObject({ screen: 'failed', screenStep: 'home_ready' });
    expect(parseTrial(result)).toEqual(result);
  });

  it('화면 실패 단계를 읽지 못하면 추측하지 않는다', async () => {
    const { dependencies } = setup();
    dependencies.runScreen.mockResolvedValueOnce('failed');
    const result = await collectTrial({
      ...dependencies,
      readScreenStep: () => Promise.reject(new Error('secret-debug')),
    });

    expect(result).toMatchObject({ screen: 'failed', screenStep: 'unknown' });
    expect(JSON.stringify(result)).not.toContain('secret-debug');
  });

  it('화면 성공 후 계측을 기다리다 중단되면 중단 상태와 수신 계측을 보존한다', async () => {
    const { dependencies } = setup();
    const result = await collectTrial({ ...dependencies, wasInterrupted: () => true });

    expect(result).toMatchObject({
      screen: 'failed',
      screenReason: 'interrupted',
      screenStep: 'unknown',
      measurementStatus: 'received',
    });
    expect(dependencies.persist).toHaveBeenCalledExactlyOnceWith(result);
  });

  it.each(['timeout', 'interrupted', 'execution_error'] as const)(
    '화면 %s 상태는 실패 사유로 보존한다',
    async (reason) => {
      const { dependencies } = setup();
      dependencies.runScreen.mockResolvedValueOnce(reason);

      const result = await collectTrial(dependencies);

      expect(result).toMatchObject({
        screen: 'failed',
        screenReason: reason,
        screenStep: 'unknown',
        measurementStatus: 'received',
      });
      expect(parseTrial(result)).toEqual(result);
      expect(dependencies.persist).toHaveBeenCalledExactlyOnceWith(result);
    },
  );

  it('화면 명령 예외를 실패로 보존하고 계측 조회와 저장을 계속한다', async () => {
    const { dependencies } = setup();
    dependencies.runScreen.mockRejectedValueOnce(new Error('secret-screen-error'));

    const result = await collectTrial(dependencies);

    expect(result).toMatchObject({ screen: 'failed', measurementStatus: 'received' });
    expect(dependencies.readMeasurement).toHaveBeenCalledOnce();
    expect(dependencies.persist).toHaveBeenCalledExactlyOnceWith(result);
    expect(JSON.stringify(result)).not.toContain('secret');
  });

  it('계측 조회 예외는 invalid로 보존하고 화면 결과를 유지한다', async () => {
    const { dependencies } = setup();
    dependencies.readMeasurement.mockRejectedValueOnce(new Error('secret-read-error'));

    const result = await collectTrial(dependencies);

    expect(result).toMatchObject({
      screen: 'passed',
      measurementStatus: 'invalid',
      measurement: null,
    });
    expect(dependencies.persist).toHaveBeenCalledExactlyOnceWith(result);
    expect(JSON.stringify(result)).not.toContain('secret');
  });

  it('received 결과가 계측 계약에 맞지 않으면 invalid로 저장한다', async () => {
    const { dependencies } = setup();
    dependencies.readMeasurement.mockResolvedValueOnce({
      kind: 'received',
      value: { version: 1, timings: [{ name: 'unknown', durationMs: 1 }], statuses: [] },
    });

    const result = await collectTrial(dependencies);

    expect(result).toMatchObject({
      screen: 'passed',
      measurementStatus: 'invalid',
      measurement: null,
    });
    expect(dependencies.persist).toHaveBeenCalledExactlyOnceWith(result);
  });

  it.each(['stopApp', 'clearMeasurement'] as const)(
    '%s 실패 시 오류를 전파하고 이후 화면·계측·저장을 실행하지 않는다',
    async (step) => {
      const { dependencies } = setup();
      const error = new Error('중단');
      dependencies[step].mockRejectedValueOnce(error);

      await expect(collectTrial(dependencies)).rejects.toBe(error);

      expect(dependencies.runScreen).not.toHaveBeenCalled();
      expect(dependencies.readMeasurement).not.toHaveBeenCalled();
      expect(dependencies.persist).not.toHaveBeenCalled();
      expect(dependencies.clearMeasurement).toHaveBeenCalledTimes(step === 'stopApp' ? 0 : 1);
    },
  );

  it('저장 실패는 성공 결과로 숨기지 않고 전파한다', async () => {
    const { dependencies } = setup();
    const error = new Error('저장 실패');
    dependencies.persist.mockRejectedValueOnce(error);

    await expect(collectTrial(dependencies)).rejects.toBe(error);
    expect(dependencies.persist).toHaveBeenCalledOnce();
  });

  it.each([0, -1, 1.5, Number.NaN])('유효하지 않은 번호 %s는 저장하지 않는다', async (sequence) => {
    const { dependencies } = setup();

    await expect(collectTrial(dependencies, sequence)).rejects.toThrow('실행 순서를 확인하세요.');
    expect(dependencies.persist).not.toHaveBeenCalled();
  });
});
