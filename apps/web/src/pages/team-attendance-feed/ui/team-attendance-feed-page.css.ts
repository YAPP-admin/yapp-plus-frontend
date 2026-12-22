/** 피드의 고정 사진 영역과 서버 정보 배치를 담당합니다. */
import { vars } from '@seed-design/css/vars';
import { style } from '@vanilla-extract/css';

export const header = style({
  position: 'sticky',
  top: 0,
  zIndex: 1,
  height: 54,
  paddingInline: 16,
  background: vars.$color.bg.layerDefault,
});
export const title = style({ margin: 0, fontSize: 18, lineHeight: '24px', textAlign: 'center' });
export const spacer = style({ width: 40 });
export const card = style({
  scrollMarginBlockStart: 54,
  padding: '14px 16px 20px',
  background: vars.$color.bg.layerDefault,
});
export const avatar = style({ width: 36, height: 36, borderRadius: vars.$radius.full });
export const team = style({ fontSize: 14, lineHeight: '19px', margin: 0 });
export const meta = style({
  fontSize: 13,
  lineHeight: '18px',
  margin: '2px 0 0',
  color: vars.$color.fg.neutralSubtle,
});
export const photoButton = style({
  display: 'block',
  width: '100%',
  aspectRatio: '361 / 260',
  padding: 0,
  border: 0,
  borderRadius: vars.$radius.r3,
  overflow: 'hidden',
  background: vars.$color.bg.neutralWeak,
  cursor: 'pointer',
  selectors: {
    '&:focus-visible': { outline: `2px solid ${vars.$color.stroke.focusRing}`, outlineOffset: 2 },
  },
});
export const photo = style({ width: '100%', height: '100%', objectFit: 'cover', display: 'block' });
export const skeletonPhoto = style({ aspectRatio: '361 / 260', borderRadius: vars.$radius.r3 });
export const count = style({
  alignSelf: 'flex-end',
  fontSize: 13,
  color: vars.$color.fg.neutralMuted,
  margin: 0,
});
export const message = style({ display: 'block', padding: 20, margin: 0 });
