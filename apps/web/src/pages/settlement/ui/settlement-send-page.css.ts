/** 송금 요약·정산 카드와 증빙 확대의 배치를 정의합니다. */
import { vars } from '@seed-design/css/vars';
import { style, styleVariants } from '@vanilla-extract/css';

export const page = style({
  display: 'flex',
  flexDirection: 'column',
  maxWidth: 480,
  width: '100%',
  marginInline: 'auto',
  minHeight: '100%',
  background: vars.$color.bg.layerDefault,
});
export const body = style({
  gap: vars.$dimension.x2,
  background: vars.$color.bg.layerBasement,
});
export const section = style({
  gap: vars.$dimension.x3,
  padding: `${vars.$dimension.x4_5} ${vars.$dimension.x5} ${vars.$dimension.x5}`,
  background: vars.$color.bg.layerDefault,
});
export const row = style({
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: vars.$dimension.x3,
});
export const title = style({ alignItems: 'center', flexWrap: 'wrap', gap: vars.$dimension.x1_5 });
export const text = style({ flex: 1, minWidth: 0, overflowWrap: 'anywhere' });
export const account = style([
  row,
  {
    padding: `${vars.$dimension.x3} ${vars.$dimension.x3} ${vars.$dimension.x3} ${vars.$dimension.x4}`,
    borderRadius: vars.$radius.r3,
    background: vars.$color.bg.neutralWeak,
  },
]);
export const callout = style([
  row,
  {
    padding: vars.$dimension.x3_5,
    borderRadius: vars.$radius.r2_5,
    background: vars.$color.bg.informativeWeak,
    color: vars.$color.fg.informativeContrast,
    minHeight: '50px',
    justifyContent: 'flex-start',
  },
]);
export const calloutIcon = style({
  width: '16px',
  height: '16px',
  flexShrink: 0,
});
export const thumbnail = style({
  position: 'relative',
  width: 48,
  height: 48,
  flexShrink: 0,
  padding: 0,
  border: `1px solid ${vars.$color.stroke.neutralMuted}`,
  borderRadius: vars.$radius.r2,
  overflow: 'hidden',
  background: vars.$color.bg.neutralWeak,
});
export const photoFrame = style({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '100%',
  height: '100%',
  overflow: 'hidden',
  selectors: { '&[data-viewer-selected]': { visibility: 'hidden' } },
});
const photoContentBase = style({ display: 'block', flexShrink: 0 });
export const photoContent = styleVariants({
  portrait: [photoContentBase, { width: '100%' }],
  landscape: [photoContentBase, { height: '100%', width: 'max-content' }],
});
export const image = styleVariants({
  portrait: { display: 'block', width: '100%', height: 'auto' },
  landscape: { display: 'block', width: 'auto', height: '100%' },
});
export const count = style({
  position: 'absolute',
  bottom: 3,
  right: 3,
  borderRadius: vars.$radius.full,
  padding: '1px 5px',
  background: vars.$color.bg.overlay,
  color: vars.$color.fg.onNeutralSolid,
  fontSize: vars.$fontSize.t2,
});
export const dialog = style({ zIndex: 250 });
