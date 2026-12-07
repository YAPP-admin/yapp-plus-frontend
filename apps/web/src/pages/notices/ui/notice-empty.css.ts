/** 게시판의 빈 상태를 분류 탭과 하단 메뉴 사이의 중앙에 배치한다. */
import { vars } from '@seed-design/css/vars';
import { style } from '@vanilla-extract/css';

export const emptyContainer = style({
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  flex: '1 1 auto',
  gap: vars.$dimension.x5,
  width: '100%',
  boxSizing: 'border-box',
});

export const emptyGraphic = style({
  width: '90px',
  height: '74px',
  pointerEvents: 'none',
  userSelect: 'none',
});

export const emptyText = style({
  fontSize: vars.$fontSize.t5,
  lineHeight: vars.$lineHeight.t5,
  fontWeight: vars.$fontWeight.regular,
  color: vars.$color.fg.neutralSubtle,
  margin: 0,
});
