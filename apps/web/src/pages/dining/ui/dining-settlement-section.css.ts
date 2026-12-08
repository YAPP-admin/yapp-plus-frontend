/** Figma 정산 영역의 여백·구분선·하단 CTA를 SEED 토큰으로 표현합니다. */
import { vars } from '@seed-design/css/vars';
import { style } from '@vanilla-extract/css';

export const section = style({
  display: 'flex',
  flexDirection: 'column',
  gap: vars.$dimension.x4,
  padding: `${vars.$dimension.x4_5} ${vars.$dimension.x5} ${vars.$dimension.x1}`,
  borderTop: `8px solid ${vars.$color.bg.layerBasement}`,
  background: vars.$color.bg.layerDefault,
});
export const emptySection = style({ paddingBottom: vars.$dimension.x5 });
export const empty = style({ padding: `${vars.$dimension.x7} 0`, textAlign: 'center' });
export const list = style({ width: '100%' });
export const row = style({
  padding: 0,
  selectors: {
    '&:not(:last-child)': { borderBottom: `1px solid ${vars.$color.stroke.neutralSubtle}` },
  },
});
export const title = style({
  display: 'flex',
  alignItems: 'center',
  gap: vars.$dimension.x1,
  minWidth: 0,
  flexWrap: 'wrap',
});
export const rowTitle = style({ minWidth: 0, overflowWrap: 'anywhere' });
export const rowLink = style({
  color: vars.$color.fg.neutral,
  textDecoration: 'none',
  selectors: {
    '&:focus-visible': {
      outline: `2px solid ${vars.$color.stroke.focusRing}`,
      outlineOffset: '2px',
    },
  },
});
export const footer = style({
  marginTop: 'auto',
  position: 'sticky',
  bottom: 0,
  display: 'grid',
  padding: `${vars.$dimension.x3} ${vars.$dimension.x5}`,
  borderTop: `1px solid ${vars.$color.stroke.neutralSubtle}`,
  background: vars.$color.bg.layerDefault,
});
export const previewPage = style({
  display: 'flex',
  flexDirection: 'column',
  minHeight: '100%',
  background: vars.$color.bg.layerBasement,
});
