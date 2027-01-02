/** RN 시작 시각은 그대로 사용하고 Unix 기준은 현재의 두 시계에서 계산합니다. */
export function readStartupClock(
  clock: Pick<Performance, 'now'> & { rnStartupTiming?: unknown } = performance,
  unixNow: () => number = Date.now,
): { runtimeStart: number | undefined; timeOrigin: number } {
  try {
    const timing = clock.rnStartupTiming;
    const start =
      timing && typeof timing === 'object' && 'startTime' in timing ? timing.startTime : undefined;
    const now = clock.now();
    // iOS의 performance.timeOrigin은 performance.now()와 기준이 다를 수 있습니다.
    return {
      runtimeStart: typeof start === 'number' ? start : undefined,
      timeOrigin: Number.isFinite(now) && now >= 0 ? unixNow() - now : Number.NaN,
    };
  } catch {
    return { runtimeStart: undefined, timeOrigin: Number.NaN };
  }
}
