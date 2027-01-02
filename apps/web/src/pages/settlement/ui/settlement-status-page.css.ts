/** SEED 레이아웃으로 표현할 수 없는 진행 막대와 화면별 작은 보정만 유지합니다. */
import { globalStyle, style } from '@vanilla-extract/css';
import { vars } from '@seed-design/css/vars';

export const info = style({ columnGap: vars.$dimension.x4, rowGap: vars.$dimension.x2 });
export const header = style({
  textAlign: 'center',
});
export const wrap = style({ overflowWrap: 'anywhere' });
export const list = style({ listStyle: 'none' });
export const meta = style({});
globalStyle(`${meta} > span + span::before`, {
  content: '""',
  display: 'inline-block',
  width: 1,
  height: 10,
  marginRight: vars.$dimension.x2,
  background: vars.$color.stroke.neutralWeak,
});
export const edit = style({
  textDecoration: 'none',
  display: 'grid',
  placeItems: 'center',
  minHeight: 44,
  padding: 0,
  border: 0,
  background: 'transparent',
  color: vars.$color.fg.neutral,
  fontSize: vars.$fontSize.t5,
  lineHeight: vars.$lineHeight.t5,
  fontWeight: vars.$fontWeight.medium,
});
export const tabs = style({
  position: 'sticky',
  top: 0,
  zIndex: 1,
  background: vars.$color.bg.layerDefault,
  paddingInline: vars.$dimension.x4,
  borderBottom: `1px solid ${vars.$color.stroke.neutralMuted}`,
});
export const tab = style({
  position: 'relative',
  minHeight: 44,
  padding: vars.$dimension.x2_5,
  fontSize: vars.$fontSize.t5,
  lineHeight: vars.$lineHeight.t5,
  fontWeight: vars.$fontWeight.bold,
  color: vars.$color.fg.neutralSubtle,
  selectors: {
    '&[data-selected]': { color: vars.$color.fg.neutral },
    '&[data-selected]::after': {
      content: '',
      position: 'absolute',
      bottom: 0,
      left: 0,
      right: 0,
      borderBottom: `2px solid ${vars.$color.fg.neutral}`,
    },
  },
});
export const calloutIcon = style({ flexShrink: 0 });
export const progress = style({
  appearance: 'none',
  border: 0,
  width: '100%',
  height: 6,
  borderRadius: vars.$radius.full,
  overflow: 'hidden',
  background: vars.$color.bg.neutralWeak,
});
globalStyle(`${progress}::-webkit-progress-bar`, {
  background: vars.$color.bg.neutralWeak,
  borderRadius: vars.$radius.full,
});
globalStyle(`${progress}::-webkit-progress-value`, {
  background: vars.$color.bg.brandSolid,
  borderRadius: vars.$radius.full,
});
globalStyle(`${progress}::-moz-progress-bar`, {
  background: vars.$color.bg.brandSolid,
  borderRadius: vars.$radius.full,
});
export const empty = style({
  flex: 1,
  minHeight: 180,
  display: 'grid',
  placeItems: 'center',
  margin: 0,
  color: vars.$color.fg.neutralSubtle,
  fontSize: vars.$fontSize.t4,
});
