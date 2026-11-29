/** Figma 정산 영역의 여백·구분선·하단 CTA를 SEED 토큰으로 표현합니다. */
import { vars } from '@seed-design/css/vars';
import { style } from '@vanilla-extract/css';

export const section = style({
  display: 'flex',
  flexDirection: 'column',
  gap: 8,
  padding: '18px 20px 8px',
  borderTop: `8px solid ${vars.$color.bg.layerBasement}`,
  background: vars.$color.bg.layerDefault,
});
export const empty = style({ padding: '28px 0', textAlign: 'center' });
export const list = style({ margin: '6px 0 0', padding: 0 });
export const row = style({
  padding: '12px 0',
  selectors: {
    '&:not(:last-child)': { borderBottom: `1px solid ${vars.$color.stroke.neutralMuted}` },
  },
});
export const title = style({
  display: 'flex',
  alignItems: 'center',
  gap: 4,
  overflowWrap: 'anywhere',
});
export const footer = style({
  marginTop: 'auto',
  position: 'sticky',
  bottom: 0,
  display: 'grid',
  padding: '12px 20px',
  paddingBottom: 'max(12px, env(safe-area-inset-bottom))',
  borderTop: `1px solid ${vars.$color.stroke.neutralSubtle}`,
  background: vars.$color.bg.layerDefault,
});
export const previewPage = style({
  display: 'flex',
  flexDirection: 'column',
  minHeight: '100%',
  background: vars.$color.bg.layerBasement,
});
