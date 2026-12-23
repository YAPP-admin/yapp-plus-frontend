/** 수정 시트만 떠 있는 모서리·여백을 적용하고 작은 화면의 본문 스크롤을 허용합니다. */
import { vars } from '@seed-design/css/vars';
import { style } from '@vanilla-extract/css';

export const sheetContent = style({
  selectors: {
    '&&': {
      marginInline: vars.$dimension.x2_5,
      marginBottom: `max(${vars.$dimension.x2_5}, var(--seed-safe-area-bottom))`,
      borderRadius: vars.$radius.r4,
      paddingBottom: 0,
      maxHeight: `calc(100% - var(--seed-safe-area-top) - max(${vars.$dimension.x2_5}, var(--seed-safe-area-bottom)) - ${vars.$dimension.x2_5})`,
      wordBreak: 'keep-all',
    },

    // 화면 끝까지 이어지는 SEED 기본 배경을 없애 하단 모서리와 safe-area 여백을 드러냅니다.
    '&::after': { display: 'none' },
  },
  '@media': {
    '(prefers-reduced-motion: reduce)': {
      animation: 'none !important',
      transition: 'none !important',
    },
  },
});
export const sheetHandleArea = style({
  display: 'flex',
  flexShrink: 0,
  justifyContent: 'center',
  padding: `${vars.$dimension.x3_5} ${vars.$dimension.x2_5}`,
});
export const sheetHandle = style({
  width: vars.$dimension.x13,
  height: vars.$dimension.x1,
  borderRadius: vars.$radius.full,
  background: vars.$color.bg.neutralWeak,
});
export const sheetContainer = style({
  padding: `0 ${vars.$dimension.x4_5} ${vars.$dimension.x4_5}`,
  minHeight: 0,
  overflowY: 'auto',
});
