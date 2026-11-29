/** 목록의 탭·상태 필터·카드 간격을 SEED 토큰으로 표현합니다. */
import { vars } from '@seed-design/css/vars';
import { style } from '@vanilla-extract/css';

export const page = style({ maxWidth: 480, marginInline: 'auto', width: '100%' });
export const tabLabel = style({ position: 'relative' });
export const dot = style({ position: 'absolute', top: 0, right: -8 });

export const tabs = style({
  padding: '0 16px',
  borderBottom: `1px solid ${vars.$color.stroke.neutralMuted}`,
});
export const tab = style({
  flex: 1,
  minHeight: 44,
  fontWeight: vars.$fontWeight.bold,
  position: 'relative',
  gap: 2,
  selectors: {
    '&[data-selected]::after': {
      content: '',
      position: 'absolute',
      bottom: 0,
      left: 0,
      right: 0,
      borderBottom: `2px solid ${vars.$color.fg.neutral}`,
    },
  },
});
export const content = style({ padding: '24px 20px' });
export const filters = style({ display: 'flex', gap: 8, padding: '0 0 4px', margin: 0, border: 0 });
export const filter = style({
  border: 0,
  borderRadius: vars.$radius.full,
  minWidth: 48,
  minHeight: 36,
  padding: '0 14px',
  background: vars.$color.bg.neutralWeak,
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
export const list = style({ listStyle: 'none', margin: 0, padding: 0 });
export const row = style({
  position: 'relative',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'flex-start',
  gap: 10,
  padding: '16px 0 18px',
  borderBottom: `1px solid ${vars.$color.stroke.neutralMuted}`,
});
export const titleLink = style({
  color: 'inherit',
  textDecoration: 'none',
  selectors: {
    '&::after': { content: '', position: 'absolute', inset: 0 },
    '&:focus-visible': { outline: `2px solid ${vars.$color.fg.brand}`, outlineOffset: 2 },
  },
});
export const meta = style({
  display: 'flex',
  flexWrap: 'wrap',
  justifyContent: 'space-between',
  gap: 8,
  width: '100%',
  color: vars.$color.fg.neutralSubtle,
  fontSize: vars.$fontSize.t2,
  lineHeight: vars.$lineHeight.t2,
});
export const date = style({ display: 'inline-flex', alignItems: 'center', gap: 4 });
export const empty = style({ padding: '36px 0', textAlign: 'center' });
