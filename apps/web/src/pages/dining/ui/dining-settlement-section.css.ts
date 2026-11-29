/** Figma 정산 영역의 여백·구분선·하단 CTA를 SEED 토큰으로 표현합니다. */
import { vars } from '@seed-design/css/vars';
import { style } from '@vanilla-extract/css';

export const section = style({
  display: 'flex',
  flexDirection: 'column',
  gap: vars.$dimension.x2,
  padding: `${vars.$dimension.x4_5} ${vars.$dimension.x5} ${vars.$dimension.x2}`,
  borderTop: `8px solid ${vars.$color.bg.layerBasement}`,
  background: vars.$color.bg.layerDefault,
});
export const empty = style({ padding: `${vars.$dimension.x7} 0`, textAlign: 'center' });
export const list = style({ margin: `${vars.$dimension.x1_5} 0 0`, padding: 0 });
export const row = style({
  padding: `${vars.$dimension.x3} 0`,
  selectors: {
    '&:not(:last-child)': { borderBottom: `1px solid ${vars.$color.stroke.neutralMuted}` },
  },
});
export const title = style({
  display: 'flex',
  alignItems: 'center',
  gap: vars.$dimension.x1,
  overflowWrap: 'anywhere',
});
export const footer = style({
  marginTop: 'auto',
  position: 'sticky',
  bottom: 0,
  display: 'grid',
  padding: `${vars.$dimension.x3} ${vars.$dimension.x5}`,
  paddingBottom: `max(${vars.$dimension.x3}, env(safe-area-inset-bottom))`,
  borderTop: `1px solid ${vars.$color.stroke.neutralSubtle}`,
  background: vars.$color.bg.layerDefault,
});
export const previewPage = style({
  display: 'flex',
  flexDirection: 'column',
  minHeight: '100%',
  background: vars.$color.bg.layerBasement,
});
