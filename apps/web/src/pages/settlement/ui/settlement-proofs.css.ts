/** 기존 증빙과 새로 선택한 사진에 같은 크기의 썸네일을 적용합니다. */
import { vars } from '@seed-design/css/vars';
import { globalStyle, style } from '@vanilla-extract/css';

export const row = style({
  overflowX: 'auto',
  padding: `${vars.$dimension.x1} ${vars.$dimension.x1} ${vars.$dimension.x1} 0`,
});
export const preview = style({
  // 확대 화면에서는 썸네일의 삭제 버튼용 마스크와 잘라내기를 해제합니다.
  selectors: {
    '&&': {
      width: '100%',
      height: 'auto',
      minHeight: 0,
      maxHeight: '65dvh',
      objectFit: 'contain',
      borderRadius: 0,
      maskImage: 'none',
    },
  },
});

export const thumbnail = style({
  display: 'grid',
  placeItems: 'center',
  selectors: {
    '&&': {
      width: 80,
      height: 80,
      padding: 0,
      borderRadius: vars.$radius.r3,
    },
  },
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

globalStyle(`${thumbnail} > img`, { objectFit: 'cover' });
