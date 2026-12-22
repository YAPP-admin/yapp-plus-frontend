/** RN의 기본 시간 기준이 무효화돼도 실제 시작 시각을 Unix 초로 변환할 수 있는지 검증합니다. */
import { expect, it } from 'vitest';
import { readStartupClock } from './startup-clock';

it('Sentry가 timeOrigin을 비운 뒤에도 같은 단조 시계로 경과 시간을 계산한다', () => {
  const clock = { now: () => 1500, timeOrigin: 0, rnStartupTiming: { startTime: 1000 } };
  expect(readStartupClock(clock, () => 1_700_000_001_500)).toEqual({
    runtimeStart: 1000,
    timeOrigin: 1_700_000_000_000,
  });
});

it('RN 시작 시각이 빠지면 이후 시각으로 대체하지 않는다', () => {
  const clock = { now: () => 1500 };
  expect(readStartupClock(clock, () => 1_700_000_001_500).runtimeStart).toBeUndefined();
});
