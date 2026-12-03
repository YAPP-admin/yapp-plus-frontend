/** SEED 레이아웃으로 표현할 수 없는 진행 막대와 화면별 작은 보정만 유지합니다. */
import { globalStyle, style } from '@vanilla-extract/css';
import { vars } from '@seed-design/css/vars';

export const header = style({ textAlign: 'center' });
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
  padding: 0,
  border: 0,
  background: 'transparent',
  color: vars.$color.fg.neutralSubtle,
  fontSize: vars.$fontSize.t4,
  lineHeight: vars.$lineHeight.t4,
  fontWeight: vars.$fontWeight.medium,
});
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
