/** 증빙은 SEED의 80px 썸네일을 사용하고, 가로 목록과 확대 이미지의 넘침만 조정합니다. */
import { vars } from '@seed-design/css/vars';
import { globalStyle, style } from '@vanilla-extract/css';

export const row = style({
  overflowX: 'auto',
  padding: `${vars.$dimension.x1} ${vars.$dimension.x1} ${vars.$dimension.x1} 0`,
});
export const preview = style({
  position: 'static',
  width: '100%',
  height: 'auto',
  maxHeight: '65dvh',
  objectFit: 'contain',
});

export const savedThumbnail = style({
  display: 'grid',
  placeItems: 'center',
  width: 80,
  height: 80,
  border: 0,
  padding: 0,
  borderRadius: vars.$radius.r3,
  overflow: 'hidden',
  background: vars.$color.bg.neutralWeak,
});
export const savedBadge = style({
  position: 'absolute',
  bottom: 0,
  insetInline: 0,
  height: 24,
  display: 'grid',
  placeItems: 'center',
  background: vars.$color.bg.overlay,
  color: vars.$color.fg.onNeutralSolid,
  fontSize: vars.$fontSize.t2,
});
export const savedRemove = style({
  position: 'absolute',
  right: -4,
  top: -4,
  border: 0,
  width: 20,
  height: 20,
  borderRadius: vars.$radius.full,
  display: 'grid',
  placeItems: 'center',
  background: vars.$color.bg.neutralSolid,
  color: vars.$color.fg.onNeutralSolid,
});

globalStyle(`${savedThumbnail} > img`, { objectFit: 'cover' });
