/** 계좌 필드와 텍스트 은행 목록 배치입니다. 시트의 포커스·닫기는 SEED가 관리합니다. */
import { vars } from '@seed-design/css/vars';
import { style } from '@vanilla-extract/css';

export const section = style({ border: 0 });
export const number = style({ flex: 1, minWidth: 0 });
export const bankTrigger = style({
  display: 'flex',
  alignItems: 'center',
  gap: vars.$dimension.x1,
  width: 140,
  flexShrink: 0,
  minHeight: 52,
  padding: `0 ${vars.$dimension.x4}`,
  border: `1px solid ${vars.$color.stroke.neutralWeak}`,
  borderRadius: vars.$radius.r3,
  background: vars.$color.bg.layerDefault,
  color: vars.$color.fg.neutral,
  fontSize: vars.$fontSize.t5,
  selectors: {
    '&:focus-visible, &[aria-expanded="true"]': {
      borderColor: vars.$color.stroke.neutralContrast,
      boxShadow: `inset 0 0 0 1px ${vars.$color.stroke.neutralContrast}`,
      outline: 'none',
    },
  },
});
export const bankPlaceholder = style({ color: vars.$color.fg.placeholder });

// safe area가 없는 브라우저에서도 카드 하단을 띄우고, 목록만 내부에서 스크롤합니다.
export const bankSheet = style({
  marginInline: vars.$dimension.x2_5,
  marginBottom: `max(${vars.$dimension.x2_5}, var(--seed-safe-area-bottom, env(safe-area-inset-bottom, 0px)))`,
  borderRadius: vars.$radius.r4,
  paddingBottom: vars.$dimension.x4_5,
  maxHeight: `min(80dvh, calc(100dvh - var(--seed-safe-area-top, 0px) - max(${vars.$dimension.x2_5}, var(--seed-safe-area-bottom, env(safe-area-inset-bottom, 0px))) - ${vars.$dimension.x5}))`,
  overflow: 'hidden',
  selectors: { '&::after': { display: 'none' } },
});
export const bankHandle = style({
  top: 14,
  width: 52,
  backgroundColor: vars.$color.bg.neutralWeak,
});
export const bankHeader = style({
  padding: `${vars.$dimension.x8} ${vars.$dimension.x4_5} ${vars.$dimension.x2}`,
  flexShrink: 0,
});
export const bankTitle = style({
  paddingInline: 0,
  fontSize: vars.$fontSize.t7,
  lineHeight: vars.$lineHeight.t7,
});
export const bankList = style({
  flex: '1 1 auto',
  overflowY: 'auto',
  minHeight: 0,
  paddingInline: vars.$dimension.x4_5,
  overscrollBehaviorY: 'contain',
});
export const bankOption = style({
  flexShrink: 0,
  display: 'block',
  width: '100%',
  minHeight: 52,
  padding: '0',
  border: 0,
  background: 'transparent',
  fontSize: vars.$fontSize.t5,
  lineHeight: vars.$lineHeight.t5,
  textAlign: 'left',
  selectors: {
    '&:focus-visible': { outline: `2px solid ${vars.$color.fg.brand}`, outlineOffset: -2 },
  },
});

export const legend = style({
  fontWeight: vars.$fontWeight.bold,
  fontSize: vars.$fontSize.t5,
  marginBottom: vars.$dimension.x2,
  padding: 0,
});
