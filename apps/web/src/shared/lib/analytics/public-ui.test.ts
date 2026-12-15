import { expect, it } from 'vitest';
import { maskReplayAttribute } from './public-ui';

it('동적 스타일시트를 식별하면서 링크 주소는 가린다', () => {
  expect(maskReplayAttribute('rel', 'stylesheet')).toBe('stylesheet');
  expect(maskReplayAttribute('href', '/assets/screen.css')).toBe('');
  expect(maskReplayAttribute('rel', 'noopener')).toBe('');
  expect(maskReplayAttribute('_cssText', '.screen { display: grid; }')).toBe(
    '.screen { display: grid; }',
  );
});

it('화면 표현을 보존하고 개인정보가 들어갈 수 있는 속성은 가린다', () => {
  const style = maskReplayAttribute(
    'style',
    '--seed-box-display-base: grid; --layer-index: 5; gap: var(--seed-dimension-x3); background-image: url(https://example.com/secret); --private: secret',
  );
  expect(style).toContain('--seed-box-display-base: grid');
  expect(style).toContain('--layer-index: 5');
  expect(style).toContain('gap: var(--seed-dimension-x3)');
  expect(style).not.toContain('secret');
  expect(maskReplayAttribute('data-seed-user-color-scheme', 'dark')).toBe('dark');
  expect(maskReplayAttribute('data-checked', 'true')).toBe('true');
  expect(maskReplayAttribute('data-loading-state', 'error')).toBe('error');
  expect(maskReplayAttribute('rr_width', '120px')).toBe('120px');
  expect(maskReplayAttribute('clip-path', 'url(#clip0_notice_error)')).toBe(
    'url(#clip0_notice_error)',
  );
  expect(maskReplayAttribute('aria-label', '홍길동')).toBe('');
  expect(maskReplayAttribute('data-notice-image-src', 'https://example.com/secret')).toBe('');
  const masked = maskReplayAttribute(
    'style',
    'content: "홍길동"; background: url(https://example.com/secret); --secret: 홍길동',
  );
  expect(masked).not.toContain('홍길동');
  expect(masked).not.toContain('secret');
  expect(maskReplayAttribute('style', 'aspect-ratio: 1.5; padding-inline: 16px')).toContain(
    'aspect-ratio: 1.5',
  );
});
