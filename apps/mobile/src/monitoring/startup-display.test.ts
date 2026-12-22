/** RN 실행 동안 보존되는 표시 준비 값과 구독 수명을 검증합니다. */
import { expect, it, vi } from 'vitest';
import { createStartupDisplayStore } from './startup-display';

it('최초 준비에서만 구독에 알리고 늦게 연결한 화면도 준비 값을 읽습니다', () => {
  const store = createStartupDisplayStore();
  const read = vi.fn<() => void>(() => {
    expect(store.getSnapshot()).toBe(true);
  });
  const unsubscribe = store.subscribe(read);

  expect(store.getSnapshot()).toBe(false);
  store.markReady();
  store.markReady();
  expect(read).toHaveBeenCalledOnce();

  unsubscribe();
  const late = vi.fn<() => void>();
  const unsubscribeLate = store.subscribe(late);
  expect(store.getSnapshot()).toBe(true);
  expect(late).not.toHaveBeenCalled();
  unsubscribeLate();
});

it('준비 전에 해제한 구독은 알림을 받지 않습니다', () => {
  const store = createStartupDisplayStore();
  const removed = vi.fn<() => void>();
  const retained = vi.fn<() => void>();
  const unsubscribe = store.subscribe(removed);
  store.subscribe(retained);
  unsubscribe();
  store.markReady();
  expect(removed).not.toHaveBeenCalled();
  expect(retained).toHaveBeenCalledOnce();
});
