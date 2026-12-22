import { describe, expect, it } from 'vitest';
import { moimPreviewEnabled } from './moim-preview-config';

describe('모임 검수 빌드 설정', () => {
  it.each([
    ['true', undefined, true],
    ['false', undefined, false],
    [undefined, undefined, false],
    ['TRUE', undefined, false],
    ['true', 'production', false],
    ['true', 'preview', false],
  ])('플래그 %s와 Vercel 환경 %s에서 활성화는 %s이다', (flag, env, expected) => {
    expect(moimPreviewEnabled(flag, env)).toBe(expected);
  });
});
