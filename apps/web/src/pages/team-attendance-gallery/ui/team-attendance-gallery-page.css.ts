/** 인증 현황과 세션별 사진 목록의 간격, 진행률, 링크 상태를 정의합니다. */
import { vars } from '@seed-design/css/vars';
import { globalStyle, style } from '@vanilla-extract/css';

export const header = style({
  position: 'sticky',
  top: 0,
  zIndex: 1,
  height: 54,
  paddingInline: 16,
  background: vars.$color.bg.layerDefault,
});
export const heading = style({ margin: 0, fontSize: 18, lineHeight: '24px' });
export const headerSpacer = style({ width: 40 });
export const progressSection = style({
  padding: '14px 20px 18px',
  background: vars.$color.bg.layerDefault,
});
export const progressHeader = style({ fontSize: 14 });
export const progress = style({
  width: '100%',
  height: 6,
  margin: '12px 0 16px',
  accentColor: vars.$color.bg.brandSolid,
});
export const teams = style({
  overflowX: 'auto',
  margin: 0,
  padding: 0,
  listStyleType: "''",
});
export const team = style({
  flex: '0 0 auto',
  fontSize: 12,
  color: vars.$color.fg.neutralMuted,
});
export const avatarWrap = style({ position: 'relative', width: 40, height: 40 });
export const avatar = style({ width: 40, height: 40, borderRadius: '50%', objectFit: 'cover' });
export const check = style({
  position: 'absolute',
  right: -1,
  bottom: -1,
  display: 'grid',
  placeItems: 'center',
  width: 16,
  height: 16,
  borderRadius: '50%',
  color: vars.$color.palette.staticWhite,
  background: vars.$color.bg.positiveSolid,
  fontSize: 10,
});
export const session = style({
  background: vars.$color.bg.layerDefault,
  paddingBottom: 16,
});
export const sessionTitle = style({
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  width: '100%',
  padding: '14px 20px',
  background: 'transparent',
  border: 0,
  borderBottom: `1px solid ${vars.$color.stroke.neutralMuted}`,
  fontSize: 16,
  fontWeight: 700,
  textAlign: 'left',
  textDecoration: 'none',
  color: vars.$color.fg.neutral,
  cursor: 'pointer',
  selectors: {
    '&:focus-visible': { outline: `2px solid ${vars.$color.stroke.focusRing}`, outlineOffset: -2 },
  },
});
export const photo = style({
  position: 'relative',
  aspectRatio: '1',
  overflow: 'hidden',
  padding: 0,
  border: 0,
  background: vars.$color.bg.neutralSubtle,
  cursor: 'pointer',
  selectors: {
    '&:focus-visible': { outline: `2px solid ${vars.$color.stroke.focusRing}`, outlineOffset: -2 },
  },
});
export const message = style({ margin: 0, padding: 20, background: vars.$color.bg.layerDefault });
export const srOnly = style({
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  clipPath: 'inset(50%)',
  whiteSpace: 'nowrap',
});

globalStyle(`${progressHeader} h2`, { margin: 0, fontSize: 16, lineHeight: '22px' });
globalStyle(`${session} h2`, { margin: 0 });
globalStyle(`${photo} img`, {
  display: 'block',
  width: '100%',
  height: '100%',
  objectFit: 'cover',
});
globalStyle(`${photo} span`, {
  position: 'absolute',
  bottom: 6,
  left: 6,
  padding: '2px 6px',
  borderRadius: 9999,
  color: vars.$color.palette.staticWhite,
  background: '#000000a1',
  fontSize: 11,
});
