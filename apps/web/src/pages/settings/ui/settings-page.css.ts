import { vars } from '@seed-design/css/vars';
import { style } from '@vanilla-extract/css';

export const headerTitle = style({
  margin: 0,
  fontSize: vars.$fontSize.t6,
  lineHeight: vars.$lineHeight.t6,
  fontWeight: vars.$fontWeight.bold,
  color: vars.$color.fg.neutral,
});

export const headerSpacer = style({
  width: '24px',
  height: '24px',
});

export const screen = style({
  height: '100%',
});

export const content = style({
  selectors: {
    '&&': {
      flex: '1 1 0',
      minHeight: 0,
    },
  },
});

export const menuItem = style({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  height: '60px',
  padding: '16px 0',
  boxSizing: 'border-box',
  textDecoration: 'none',
  color: vars.$color.fg.neutral,
  border: 'none',
  background: 'none',
  width: '100%',
  cursor: 'pointer',
  textAlign: 'left',
});

export const menuLabel = style({
  fontSize: vars.$fontSize.t5,
  lineHeight: vars.$lineHeight.t5,
  fontWeight: vars.$fontWeight.bold,
  color: vars.$color.fg.neutral,
});

export const menuChevron = style({
  width: '24px',
  height: '24px',
  flexShrink: 0,
});

// SEED Design Switch Styles
export const switchRoot = style({
  display: 'inline-flex',
  alignItems: 'center',
  cursor: 'pointer',
});

export const switchControl = style({
  position: 'relative',
  display: 'inline-flex',
  alignItems: 'center',
  width: '52px',
  height: '28px',
  padding: '2px',
  borderRadius: vars.$radius.full,
  boxSizing: 'border-box',
  transition: 'background-color 0.2s ease',
  selectors: {
    '&[data-checked="true"]': {
      background: vars.$color.bg.brandSolid,
    },
    '&[data-checked="false"]': {
      background: '#DCDEE3',
    },
  },
});

export const switchThumb = style({
  display: 'block',
  width: '24px',
  height: '24px',
  borderRadius: vars.$radius.full,
  background: '#FFFFFF',
  boxShadow: '0 1px 3px rgba(0, 0, 0, 0.15)',
  transition: 'transform 0.2s ease',
  selectors: {
    [`${switchControl}[data-checked="true"] &`]: {
      transform: 'translateX(24px)',
    },
    [`${switchControl}[data-checked="false"] &`]: {
      transform: 'translateX(0)',
    },
  },
});

export const bottomSection = style({
  display: 'flex',
  flexDirection: 'column',
  padding: '12px 16px',
  width: '100%',
  boxSizing: 'border-box',
});

export const logoutButton = style({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '100%',
  padding: '16px 20px',
  borderRadius: '12px',
  border: '1px solid #DCDEE3',
  background: vars.$color.bg.layerDefault,
  color: vars.$color.fg.neutral,
  fontSize: vars.$fontSize.t6,
  lineHeight: vars.$lineHeight.t6,
  fontWeight: vars.$fontWeight.bold,
  cursor: 'pointer',
  transition: 'background-color 0.15s ease, transform 0.15s ease',
  ':active': {
    transform: 'scale(0.99)',
    background: vars.$color.bg.neutralMuted,
  },
});

// Portal에서도 기존 화면 위 표시 순서를 유지하고 시각 규격은 SEED에 맡깁니다.
export const dialogPositioner = style({ zIndex: 101 });

/** 선택과 별개인 권한·실패 상태를 스위치 설명으로 표시합니다. */
export const notificationHint = style({
  margin: 0,
  paddingBottom: vars.$dimension.x3,
  fontSize: vars.$fontSize.t3,
  lineHeight: vars.$lineHeight.t3,
  color: vars.$color.fg.neutralMuted,
});
