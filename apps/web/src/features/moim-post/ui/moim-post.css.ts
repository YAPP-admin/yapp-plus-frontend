/** 게시물 내용과 독립 조작 영역을 구분하고 목록과 상세의 사진 배치를 정의합니다. */
import { vars } from '@seed-design/css/vars';
import { style } from '@vanilla-extract/css';
import heart from './heart.svg';
import messageCircle from './message-circle.svg';

export const post = style({
  position: 'relative',
  boxSizing: 'border-box',
  color: vars.$color.fg.neutral,
  overflowWrap: 'anywhere',
});
export const body = style({ whiteSpace: 'pre-wrap', margin: 0 });

// 게시물 열기 위에 사진과 슬롯을 독립적으로 배치해 버튼을 중첩하지 않습니다.
export const control = style({ position: 'relative', minWidth: 0 });
const button = style({
  padding: 0,
  border: 0,
  cursor: 'pointer',
  background: 'transparent',
  ':focus-visible': { outline: `3px solid ${vars.$color.fg.brand}`, outlineOffset: -3 },
});
export const openPost = style([button, { position: 'absolute', inset: 0 }]);

const reaction = style({
  display: 'inline-flex',
  gap: vars.$dimension.x1,
  alignItems: 'center',
  '::before': {
    content: '""',
    width: vars.$dimension.x4,
    height: vars.$dimension.x4,
    backgroundColor: 'currentColor',
  },
});
export const likes = style([reaction, { '::before': { maskImage: `url("${heart}")` } }]);
export const comments = style([reaction, { '::before': { maskImage: `url("${messageCircle}")` } }]);

export const grid = style({
  display: 'grid',
  height: 200,
  gap: vars.$dimension.x1,
  gridTemplateColumns: 'minmax(0, 1fr) 118px',
  gridTemplateRows: 'repeat(2, minmax(0, 1fr))',
  selectors: {
    '&[data-count="1"]': { gridTemplateColumns: '1fr', gridTemplateRows: '1fr' },
    '&[data-count="2"]': { gridTemplateColumns: '1fr 1fr', gridTemplateRows: '1fr' },
  },
});
export const carousel = style({
  display: 'flex',
  height: 260,
  overflowX: 'auto',
  overscrollBehaviorX: 'contain',
  scrollSnapType: 'x mandatory',
  scrollbarWidth: 'none',
  '::-webkit-scrollbar': { display: 'none' },
});
export const photo = style([
  button,
  {
    minWidth: 0,
    minHeight: 0,
    overflow: 'hidden',
    backgroundColor: vars.$color.bg.neutralWeak,
    borderRadius: vars.$radius.r2,
    selectors: {
      [`${grid} &:first-child`]: { gridRow: '1 / -1' },
      [`${carousel} &`]: {
        flex: '0 0 100%',
        scrollSnapAlign: 'start',
        borderRadius: vars.$radius.r3,
      },
    },
  },
]);
export const image = style({ display: 'block', width: '100%', height: '100%', objectFit: 'cover' });
export const more = style({
  display: 'grid',
  placeItems: 'center',
  height: '100%',
  color: vars.$color.palette.staticWhite,
  background: `color-mix(in srgb, ${vars.$color.palette.staticBlack} 40%, transparent)`,
});
export const counter = style({
  position: 'absolute',
  bottom: vars.$dimension.x3,
  right: vars.$dimension.x3,
  padding: `${vars.$dimension.x0_5} ${vars.$dimension.x2}`,
  borderRadius: vars.$radius.full,
  color: vars.$color.palette.staticWhite,
  display: 'flex',
  background: `color-mix(in srgb, ${vars.$color.palette.staticBlack} 50%, transparent)`,
  pointerEvents: 'none',
});
