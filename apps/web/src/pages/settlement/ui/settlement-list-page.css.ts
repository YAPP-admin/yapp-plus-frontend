/** 목록의 탭·상태 필터·카드 간격을 SEED 토큰으로 표현합니다. */
import { vars } from '@seed-design/css/vars';
import { style } from '@vanilla-extract/css';

export const page = style({ maxWidth: 480, marginInline: 'auto', width: '100%' });
export const tabLabel = style({ position: 'relative' });
export const dot = style({ position: 'absolute', top: 0, right: -8 });

export const tabs = style({
  padding: `0 ${vars.$dimension.x4}`,
  borderBottom: `1px solid ${vars.$color.stroke.neutralMuted}`,
});
export const tab = style({
  flex: 1,
  minHeight: 44,
  fontWeight: vars.$fontWeight.bold,
  position: 'relative',
  gap: vars.$dimension.x0_5,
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
export const content = style({ padding: `${vars.$dimension.x6} ${vars.$dimension.x5}` });
export const filters = style({
  display: 'flex',
  gap: vars.$dimension.x2,
  padding: `0 0 ${vars.$dimension.x1}`,
  margin: 0,
  border: 0,
});
export const filter = style({
  borderRadius: vars.$radius.full,
  minWidth: vars.$dimension.x12,
  minHeight: vars.$dimension.x9,
  paddingBlock: 0,
});
export const list = style({ listStyle: 'none', margin: 0, padding: 0 });
export const row = style({
  position: 'relative',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'flex-start',
  gap: vars.$dimension.x2_5,
  padding: `${vars.$dimension.x4} 0 ${vars.$dimension.x4_5}`,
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
  gap: vars.$dimension.x2,
  width: '100%',
  color: vars.$color.fg.neutralSubtle,
  fontSize: vars.$fontSize.t2,
  lineHeight: vars.$lineHeight.t2,
});
export const date = style({
  display: 'inline-flex',
  alignItems: 'center',
  gap: vars.$dimension.x1,
});
export const empty = style({ padding: `${vars.$dimension.x9} 0`, textAlign: 'center' });
