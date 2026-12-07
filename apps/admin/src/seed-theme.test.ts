/** 관리자 문서가 사용하는 테마 스크립트의 초기 설정과 시스템 변경 반영을 검증한다. */
import { seedThemeScript } from '@yapp-plus/ui/seed-theme';
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.restoreAllMocks();
  delete document.documentElement.dataset.seedUserColorScheme;
});

describe('시스템 색상 설정', () => {
  it.each([false, true])('초기 설정과 이후 변경을 반영한다 (다크: %s)', (initialDark) => {
    let dark = initialDark;
    const mediaQueryEvents = new EventTarget();
    vi.spyOn(window, 'matchMedia').mockImplementation(() => ({
      get matches() {
        return dark;
      },
      media: '(prefers-color-scheme: dark)',
      onchange: null,
      addEventListener: mediaQueryEvents.addEventListener.bind(mediaQueryEvents),
      removeEventListener: mediaQueryEvents.removeEventListener.bind(mediaQueryEvents),
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => true,
    }));

    window.eval(seedThemeScript);
    expect(document.documentElement.dataset.seedUserColorScheme).toBe(
      initialDark ? 'dark' : 'light',
    );
    dark = !initialDark;
    mediaQueryEvents.dispatchEvent(new Event('change'));
    expect(document.documentElement.dataset.seedUserColorScheme).toBe(
      initialDark ? 'light' : 'dark',
    );
  });
});
