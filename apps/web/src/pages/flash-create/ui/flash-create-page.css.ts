/** 폼 안에서만 상하단을 고정하고 오류 입력이 버튼에 가려지지 않게 합니다. */
import { vars } from '@seed-design/css/vars';
import { globalStyle, style } from '@vanilla-extract/css';

const bottomInset = 'var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px))';
export const page = style({
  display: 'flex',
  flexDirection: 'column',
  background: vars.$color.bg.layerDefault,
  minHeight: 'calc(100dvh - var(--seed-safe-area-top, 0px))',
});
globalStyle(`${page} :is(input, textarea, button)`, {
  scrollMarginBlock: `64px calc(88px + ${bottomInset})`,
});

const bar = style({ position: 'sticky', zIndex: 1, background: vars.$color.bg.layerDefault });
export const header = style([
  bar,
  {
    top: 0,
    minHeight: 54,
    paddingInline: vars.$dimension.x1_5,
    textAlign: 'center',
  },
]);
export const footer = style([
  bar,
  {
    bottom: 0,
    borderTop: `1px solid ${vars.$color.stroke.neutralSubtle}`,
    paddingBottom: `calc(${vars.$dimension.x3} + ${bottomInset})`,
  },
]);
