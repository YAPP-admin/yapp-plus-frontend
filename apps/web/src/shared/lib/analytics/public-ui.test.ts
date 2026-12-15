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
