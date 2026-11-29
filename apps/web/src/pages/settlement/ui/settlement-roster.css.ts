/** 명단의 검색·선택 영역만 배치합니다. safe-area는 상위 PageShell이 처리합니다. */
import { vars } from '@seed-design/css/vars';
import { style } from '@vanilla-extract/css';

export const page = style({
  minHeight: '100%',
  display: 'flex',
  flexDirection: 'column',
  background: vars.$color.bg.layerDefault,
});
export const header = style({
  display: 'grid',
  gridTemplateColumns: '44px 1fr 44px',
  alignItems: 'center',
  minHeight: 54,
  padding: '0 16px',
  textAlign: 'center',
});
export const body = style({
  display: 'flex',
  flexDirection: 'column',
  gap: vars.$dimension.x3,
  padding: '14px 16px 24px',
});
export const filters = style({ display: 'flex', gap: vars.$dimension.x2 });
export const filter = style({
  minHeight: 44,
  padding: '0 14px',
  borderRadius: vars.$radius.full,
  border: `1px solid ${vars.$color.stroke.neutralMuted}`,
  background: vars.$color.bg.layerDefault,
  color: vars.$color.fg.neutral,
  fontSize: vars.$fontSize.t4,
  selectors: {
    '&[aria-pressed="true"]': {
      background: vars.$color.bg.neutralSolid,
      color: vars.$color.fg.onNeutralSolid,
    },
    '&:focus-visible': { outline: `2px solid ${vars.$color.fg.brand}`, outlineOffset: 2 },
  },
});
export const rows = style({
  display: 'flex',
  flexDirection: 'column',
  gap: vars.$dimension.x3,
  paddingTop: vars.$dimension.x3,
});
export const row = style({ width: '100%', minHeight: 44, gap: vars.$dimension.x3 });
export const avatar = style({ flexShrink: 0, borderRadius: vars.$radius.full });
export const member = style({
  flex: 1,
  minWidth: 0,
  display: 'flex',
  flexDirection: 'column',
  gap: vars.$dimension.x0_5,
});
export const footer = style({
  marginTop: 'auto',
  position: 'sticky',
  bottom: 0,
  background: vars.$color.bg.layerDefault,
  borderTop: `1px solid ${vars.$color.stroke.neutralMuted}`,
  padding: '12px 20px',
  display: 'grid',
  gap: vars.$dimension.x2,
});
