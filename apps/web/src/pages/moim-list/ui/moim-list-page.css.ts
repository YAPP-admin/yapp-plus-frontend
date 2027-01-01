/** 모임 목록 본문만 배치합니다. 화면의 안전 영역은 상위 셸이 담당합니다. */
import { vars } from '@seed-design/css/vars';
import { style } from '@vanilla-extract/css';
import plusIcon from './plus.svg';

export const list = style({
  margin: 0,
  padding: 0,

  // WebKit에서 목록 의미를 유지하면서 표식만 숨깁니다.
  listStyleType: "''",
});

export const cardLayout = style({
  display: 'flex',
  alignItems: 'flex-start',
  gap: vars.$dimension.x3_5,
  width: '100%',
  padding: `${vars.$dimension.x4} 0`,
  border: 0,
  borderBottom: `1px solid ${vars.$color.stroke.neutralMuted}`,
});

export const card = style([
  cardLayout,
  {
    background: 'transparent',
    textAlign: 'start',
    cursor: 'pointer',
    ':focus-visible': {
      outline: `2px solid ${vars.$color.stroke.focusRing}`,
      outlineOffset: 2,
    },
    ':active': { background: vars.$color.bg.neutralSubtle },
  },
]);

export const thumbnail = style({
  flexShrink: 0,
  width: 72,
  height: 72,
  background: vars.$color.bg.neutralSubtle,
  objectFit: 'cover',
  boxSizing: 'border-box',
  border: `1px solid ${vars.$color.stroke.neutralSubtle}`,
  borderRadius: vars.$radius.r3,
});

export const summary = style({ minWidth: 0, flex: 1, overflowWrap: 'anywhere' });
export const description = style({
  overflow: 'hidden',
  whiteSpace: 'nowrap',
  textOverflow: 'ellipsis',
});
export const count = style({ marginInlineStart: 'auto', whiteSpace: 'nowrap' });

export const preparation = style({
  isolation: 'isolate',
  background: vars.$color.bg.layerDefault,
});

// 원본 PNG의 흰 바탕이 다크 모드에서 사각형으로 드러나지 않도록 합니다.
export const preparationImage = style({
  '@media': {
    '(prefers-color-scheme: dark)': { filter: 'invert(1)', mixBlendMode: 'screen' },
  },
});

export const createButton = style({
  selectors: {
    '&&': {
      position: 'fixed',
      right: `max(${vars.$dimension.x4}, env(safe-area-inset-right, 0px))`,
      bottom: `calc(${vars.$dimension.x4} + var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)))`,

      // 독립 검수 화면은 포털 버튼이 Stackflow의 화면 레이어보다 위에 있어야 합니다.
      zIndex: 100,
      paddingInline: vars.$dimension.x4,
      gap: vars.$dimension.x1,
      background: vars.$color.bg.neutralSolid,
      color: vars.$color.fg.onNeutralSolid,
    },
    '&&:is(:hover, :active)': { background: vars.$color.bg.neutralSolidPressed },
  },
});

export const createButtonWithNavigation = style({
  selectors: {
    '&&': {
      zIndex: 1,
      bottom: `calc(86px + var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)))`,
    },
  },
});

export const plus = style({
  width: vars.$dimension.x4,
  height: vars.$dimension.x4,
  background: 'currentColor',
  maskImage: `url("${plusIcon}")`,
});
