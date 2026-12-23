/** 게시판 분류 탭과 본문이 상위 화면의 가용 높이를 나눠 사용한다. */
import { vars } from '@seed-design/css/vars';
import { style } from '@vanilla-extract/css';

/** 분류 탭 아래의 빈 공간을 본문까지 전달한다. */
export const tabRoot = style({
  display: 'flex',
  flexDirection: 'column',
  flex: '1 1 0',
  minHeight: 0,
  width: '100%',
});

/** 본문 스크롤은 탭 아래의 새로고침 영역이 소유하고 빈 상태는 남은 높이를 채운다. */
export const tabContent = style({
  display: 'flex',
  flexDirection: 'column',
  flex: '1 1 0',
  minHeight: 0,
  overflow: 'visible',
});

export const tabList = style({
  display: 'flex',
  alignItems: 'center',
  gap: vars.$dimension.x4,
  width: 'auto',
  borderBottom: `1px solid ${vars.$color.stroke.neutralMuted}`,
  boxSizing: 'border-box',
  margin: 0,
  marginInline: vars.$dimension.x5,
  padding: 0,
  listStyle: 'none',
  boxShadow: 'none',
  overflow: 'visible',
  position: 'relative',
});

export const tabTrigger = style({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: '8px 6px 10px',
  background: 'none',
  border: 'none',
  fontSize: vars.$fontSize.t5,
  lineHeight: vars.$lineHeight.t5,
  fontWeight: vars.$fontWeight.bold,
  color: vars.$color.fg.placeholder,
  cursor: 'pointer',
  touchAction: 'manipulation',
  transition: 'color 150ms ease',
  margin: 0,
  height: 'auto',
  flex: 'none',
  minWidth: 0,
  ':hover': {
    color: vars.$color.fg.neutral,
  },
  selectors: {
    '&[data-selected]': {
      color: vars.$color.fg.neutral,
    },
  },
  ':focus-visible': {
    outline: `2px solid ${vars.$color.fg.neutral}`,
    outlineOffset: '2px',
    borderRadius: vars.$radius.r1,
  },
});

export const tabIndicator = style({
  position: 'absolute',
  bottom: '-1px',
  left: 0,
  width: 'var(--indicator-width)',
  height: '2px',
  backgroundColor: vars.$color.fg.neutral,
  transform: 'translateX(var(--indicator-left))',
  transition: `transform ${vars.$duration.d3} ${vars.$timingFunction.easing}`,
  '@media': {
    '(prefers-reduced-motion: reduce)': {
      transition: 'none',
    },
  },
});
