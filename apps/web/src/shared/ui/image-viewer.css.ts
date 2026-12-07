/** 전체보기의 검은 표면과 원본 비율을 유지하며 터치 확대는 브라우저에 맡깁니다. */
import { vars } from '@seed-design/css/vars';
import { style } from '@vanilla-extract/css';

export const dialog = style({
  position: 'fixed',
  inset: 0,
  margin: 0,
  padding: 0,
  border: 0,
  width: '100%',
  maxWidth: 'none',
  height: '100dvh',
  maxHeight: 'none',
  background: vars.$color.palette.staticBlack,
  color: vars.$color.palette.staticWhite,
  overflow: 'hidden',
  overscrollBehavior: 'contain',
  touchAction: 'auto',
  selectors: { '&[open]': { display: 'grid', gridTemplateRows: 'minmax(0, 1fr) auto' } },
  '::backdrop': {
    background: vars.$color.palette.staticBlack,
    overflow: 'hidden',
    overscrollBehavior: 'contain',
  },
});

export const viewport = style({
  selectors: {
    '&&': {
      display: 'block',
      width: '100%',
      height: '100%',
      minHeight: 0,
      margin: 0,
      padding: 0,
      border: 0,
      background: 'transparent',
      color: 'inherit',
      overflow: 'auto',
      overscrollBehavior: 'contain',
      touchAction: 'auto',
      cursor: 'zoom-out',
    },
  },
  ':focus-visible': {
    outline: `2px solid ${vars.$color.palette.staticWhite}`,
    outlineOffset: '-2px',
  },
});
export const imageArea = style({
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'center',
  minHeight: '100%',
  position: 'relative',
});
export const image = style({ display: 'block', width: '100%', height: 'auto', flexShrink: 0 });
export const message = style({
  position: 'absolute',
  inset: 0,
  display: 'grid',
  placeItems: 'center',
  padding: vars.$dimension.x4,
  fontSize: vars.$fontSize.t4,
});
export const toolbar = style({
  position: 'absolute',
  zIndex: 1,
  top: 'var(--safe-area-inset-top, env(safe-area-inset-top, 0px))',
  left: 0,
  right: 0,
  display: 'flex',
  alignItems: 'center',
  padding: vars.$dimension.x2,
  pointerEvents: 'none',
});
export const counter = style({
  gridColumn: 2,
  textAlign: 'center',
  fontSize: vars.$fontSize.t4,
});
export const control = style({
  pointerEvents: 'auto',
  selectors: { '&&': { background: vars.$color.palette.staticBlackAlpha800 } },
  ':disabled': { opacity: 0.4 },
  borderRadius: vars.$radius.full,
  minWidth: '44px',
  minHeight: '44px',
});
export const navigation = style({
  display: 'grid',
  gridTemplateColumns: '44px minmax(0, 1fr) 44px',
  alignItems: 'center',
  minHeight: '44px',
  padding: `${vars.$dimension.x2} ${vars.$dimension.x2} calc(var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)) + ${vars.$dimension.x2})`,
  background: vars.$color.palette.staticBlack,
});
