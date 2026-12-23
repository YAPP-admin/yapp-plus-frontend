/** 전체보기의 검은 표면과 원본 비율을 유지하며 터치 확대는 브라우저에 맡깁니다. */
import { vars } from '@seed-design/css/vars';
import { style } from '@vanilla-extract/css';

export const positioner = style({
  selectors: { '&&': { padding: 0, zIndex: 200 } },
});
export const backdrop = style({
  selectors: { '&&': { background: vars.$color.palette.staticBlack, animation: 'none' } },
});
export const dialog = style({
  selectors: {
    '&&': {
      display: 'grid',
      gridTemplateRows: 'minmax(0, 1fr) auto',
      width: '100%',
      maxWidth: 'none',
      height: '100dvh',
      maxHeight: 'none',
      padding: 0,
      margin: 0,
      border: 0,
      borderRadius: 0,
      background: 'transparent',
      color: vars.$color.palette.staticWhite,
      overflow: 'hidden',
      overscrollBehavior: 'contain',
      touchAction: 'auto',
      animation: 'none',
    },
  },
});

export const viewport = style({
  width: '100%',
  height: '100%',
  minHeight: 0,
  boxSizing: 'border-box',
  paddingTop: `calc(var(--safe-area-inset-top, env(safe-area-inset-top, 0px)) + 44px + ${vars.$dimension.x2})`,
  overflow: 'auto',
  overscrollBehavior: 'contain',
  touchAction: 'auto',
});
export const imageArea = style({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '100%',
  height: '100%',
  minHeight: 0,

  // 상단·하단 조작 영역을 제외한 실제 가용 너비와 높이를 기준으로 맞춥니다.
  containerType: 'size',
  position: 'relative',
});

// 복귀 중 이전 뷰어도 썸네일의 투영을 따라 그려지도록 기본 crossfade만 억제합니다.
const sharedImage = style({ opacity: '1 !important' });

export const imageSurface = style([
  sharedImage,
  {
    display: 'block',
    width: '100%',
    position: 'relative',
    overflow: 'hidden',
  },
]);
export const imageContent = style([sharedImage, { display: 'block', width: '100%' }]);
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
  zIndex: 3,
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
  selectors: {
    '&&': { background: vars.$color.palette.staticBlackAlpha800 },
    '&&[hidden]': { display: 'none' },
  },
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

export const linkMenu = style({ marginLeft: 'auto', pointerEvents: 'auto' });
export const menuPositioner = style({ zIndex: 4 });
export const menuBackdrop = style({
  selectors: {
    '&&': {
      position: 'absolute',
      inset: 0,
      width: '100%',
      height: '100%',
      padding: 0,
      borderRadius: 0,
      background: vars.$color.bg.overlay,
      scale: '1',
      zIndex: 2,
      touchAction: 'auto',
    },
  },
});
