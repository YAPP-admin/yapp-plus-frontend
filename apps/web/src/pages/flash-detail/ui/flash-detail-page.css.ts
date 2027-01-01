/** 번개 상세의 상하단 고정 영역과 정보·명단 배치를 정의합니다. */
import { vars } from '@seed-design/css/vars';
import { style } from '@vanilla-extract/css';

export const page = style({
  minHeight: 'calc(100dvh - var(--seed-safe-area-top, 0px))',
  overflowWrap: 'anywhere',
  wordBreak: 'keep-all',
  color: vars.$color.fg.neutral,
  background: vars.$color.bg.layerDefault,
});

const bar = style({ position: 'sticky', zIndex: 1, background: vars.$color.bg.layerDefault });
export const header = style([
  bar,
  { top: 0, textAlign: 'center', minHeight: '56px', paddingInline: vars.$dimension.x1_5 },
]);
export const footer = style([
  bar,
  {
    marginTop: 'auto',
    bottom: 0,
    padding: `${vars.$dimension.x3} ${vars.$dimension.x5}`,
    paddingBottom: `calc(${vars.$dimension.x3} + var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)))`,
    borderTop: `1px solid ${vars.$color.stroke.neutralSubtle}`,
  },
]);

export const cover = style({ width: '100%', height: '180px', objectFit: 'cover' });
export const section = style({
  borderTop: `${vars.$dimension.x2} solid ${vars.$color.bg.layerBasement}`,
});
export const info = style({
  margin: 0,
  borderTop: `1px solid ${vars.$color.stroke.neutralSubtle}`,
  paddingTop: vars.$dimension.x4,
  ':empty': { display: 'none' },
});
export const value = style({ margin: 0 });
export const chat = style({ border: `1px solid ${vars.$color.stroke.neutralWeak}` });
export const link = style({ color: 'inherit', textDecoration: 'none' });
export const address = style({ textDecoration: 'underline' });
export const list = style({ listStyleType: "''", padding: 0, margin: 0 });
export const avatar = style({ width: '40px', height: '40px', flexShrink: 0 });
export const divider = style({
  width: '1px',
  height: vars.$dimension.x2_5,
  background: vars.$color.stroke.neutralWeak,
});
export const dialogPositioner = style({ zIndex: 101 });
export const description = style({ wordBreak: 'keep-all', textWrap: 'balance' });
