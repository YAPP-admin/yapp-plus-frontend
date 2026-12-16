/** 작성 영역의 스크롤과 하단 안전 영역을 고려한 고정 버튼 배치입니다. */
import { vars } from '@seed-design/css/vars';
import { style } from '@vanilla-extract/css';

const bottomInset = 'var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px))';

export const page = style({
  minHeight: 'calc(100dvh - var(--seed-safe-area-top, 0px))',
  paddingBottom: bottomInset,
  boxSizing: 'border-box',
});

export const header = style({
  position: 'sticky',
  top: 0,
  zIndex: 1,
  textAlign: 'center',
  minHeight: 56,
  paddingInline: vars.$dimension.x4,
  background: vars.$color.bg.layerDefault,
});

export const footer = style({
  position: 'sticky',
  bottom: bottomInset,
  borderTop: `1px solid ${vars.$color.stroke.neutralSubtle}`,
  background: vars.$color.bg.layerDefault,
});

export const submit = style({ width: '100%', minHeight: 52 });
export const dialog = style({ zIndex: 101 });
