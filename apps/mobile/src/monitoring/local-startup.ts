/** 기존 초기 실행 관찰 결과를 명시적인 개발 진단에서만 로컬 파일로 전달합니다. */
import Constants from 'expo-constants';
import type { StartupStatusLog, StartupTiming } from './startup';

const FILE_NAME = 'yapp-startup-measurement.json';

type LocalTiming = {
  name: StartupTiming['name'];
  durationMs: number;
  attempt: StartupTiming['attempt'];
};

type LocalStartupResult = {
  version: 1;
  timings: LocalTiming[];
  statuses: StartupStatusLog[];
};

type LocalStartupOptions = {
  enabled: boolean;
  write: (result: LocalStartupResult) => void | Promise<void>;
  defer: (task: () => void) => void;
};

/** 기존 관찰 종료 후 한 번만 기록하며 저장 실패를 제품 흐름에 전파하지 않습니다. */
export function createLocalStartupRecorder({ enabled, write, defer }: LocalStartupOptions) {
  const timings: LocalTiming[] = [];
  const statuses: StartupStatusLog[] = [];
  let finished = false;

  return {
    recordTiming(timing: StartupTiming) {
      if (!enabled || finished) {
        return;
      }
      const durationMs = (timing.endSeconds - timing.startSeconds) * 1000;
      if (Number.isFinite(durationMs) && durationMs > 0) {
        timings.push({ name: timing.name, durationMs, attempt: timing.attempt });
      }
    },
    recordStatus(status: StartupStatusLog) {
      if (!enabled || finished) {
        return;
      }
      statuses.push({ stage: status.stage, outcome: status.outcome, attempt: status.attempt });
    },
    finish() {
      if (!enabled || finished) {
        return;
      }
      finished = true;
      const result: LocalStartupResult = { version: 1, timings, statuses };
      try {
        defer(() => {
          try {
            Promise.resolve(write(result)).catch(() => {});
          } catch {
            // 로컬 진단 실패는 화면 준비와 기존 수집에 영향을 주지 않습니다.
          }
        });
      } catch {
        // 예약 실패도 최초 실행 결과에 영향을 주지 않습니다.
      }
    },
  };
}

/** 개발 빌드와 Dev 앱에서 성능 진단을 명시한 경우에만 활성화합니다. */
export const isLocalPerformanceEnabled =
  typeof __DEV__ !== 'undefined' &&
  __DEV__ &&
  Constants.expoConfig?.extra?.appVariant === 'dev' &&
  process.env.EXPO_PUBLIC_PERF_TEST === 'true';

/** 개발 빌드와 Dev 앱에서 진단 옵션을 명시한 경우에만 캐시에 결과를 기록합니다. */
export const localStartupRecorder = createLocalStartupRecorder({
  enabled: isLocalPerformanceEnabled,
  defer: (task) => {
    setTimeout(task, 0);
  },
  write: async (result) => {
    const { File, Paths } = await import('expo-file-system');
    await new File(Paths.cache, FILE_NAME).write(JSON.stringify(result));
  },
});
