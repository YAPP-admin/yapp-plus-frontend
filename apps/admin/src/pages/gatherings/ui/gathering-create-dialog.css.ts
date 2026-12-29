/** 소모임 만들기 모달의 스타일입니다. 본문만 스크롤하고 저장·취소 버튼은 항상 보입니다. */
import { style } from '@vanilla-extract/css';
import { vars } from '@seed-design/css/vars';

const focusOutline = `2px solid ${vars.$color.stroke.neutralContrast}`;

export const dialog = style({
  width: 'min(40rem, calc(100vw - 2rem))',
  maxWidth: 'none',
  maxHeight: 'calc(100dvh - 2rem)',
  color: vars.$color.fg.neutral,
});

export const form = style({ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 });

export const body = style({
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 1fr)',
  flex: 1,
  gap: vars.$dimension.x5,
  minHeight: 0,
  overflowY: 'auto',
});

export const columns = style({
  display: 'grid',
  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  alignItems: 'start',
  gap: vars.$dimension.x4,
  '@media': { 'screen and (max-width: 42rem)': { gridTemplateColumns: 'minmax(0, 1fr)' } },
});

export const help = style({
  margin: 0,
  color: vars.$color.fg.neutralMuted,
  fontSize: vars.$fontSize.t2,
  fontWeight: vars.$fontWeight.regular,
  lineHeight: vars.$lineHeight.t2,
});

export const description = style({ minHeight: '5rem' });

export const label = style({
  margin: `0 0 ${vars.$dimension.x2}`,
  fontSize: vars.$fontSize.t4,
  fontWeight: vars.$fontWeight.medium,
  lineHeight: vars.$lineHeight.t4,
});

export const target = style({
  display: 'grid',
  gap: vars.$dimension.x3,
  minWidth: 0,
  margin: 0,
  padding: vars.$dimension.x4,
  border: `1px solid ${vars.$color.stroke.neutralMuted}`,
  borderRadius: vars.$radius.r3,
  background: vars.$color.bg.layerDefault,
});

/** legend를 테두리 위가 아니라 상자 안의 첫 줄에 둡니다. */
export const legend = style({
  float: 'left',
  padding: 0,
  fontSize: vars.$fontSize.t4,
  fontWeight: vars.$fontWeight.bold,
  lineHeight: vars.$lineHeight.t4,
});

export const required = style({ color: vars.$color.fg.critical });

export const memberField = style({ display: 'grid', gap: vars.$dimension.x2 });

export const loadError = style({
  display: 'flex',
  alignItems: 'center',
  gap: vars.$dimension.x2,
});

export const results = style({
  maxHeight: '12rem',
  margin: 0,
  padding: vars.$dimension.x1,
  overflowY: 'auto',
  border: `1px solid ${vars.$color.stroke.neutralMuted}`,
  borderRadius: vars.$radius.r3,
  listStyle: 'none',
});

export const result = style({
  width: '100%',
  minHeight: '2.75rem',
  paddingInline: vars.$dimension.x3,
  border: 0,
  borderRadius: vars.$radius.r2,
  background: 'transparent',
  color: 'inherit',
  font: 'inherit',
  textAlign: 'left',
  cursor: 'pointer',
  selectors: {
    '&:hover': { background: vars.$color.bg.neutralWeak },
    '&:focus-visible': { outline: focusOutline, outlineOffset: '-2px' },
  },
});

export const chips = style({
  display: 'flex',
  flexWrap: 'wrap',
  gap: vars.$dimension.x2,
  margin: 0,
  padding: 0,
  listStyle: 'none',
});

export const chip = style({
  display: 'inline-flex',
  alignItems: 'center',
  minHeight: '2rem',
  paddingInlineStart: vars.$dimension.x3,
  borderRadius: vars.$radius.full,
  background: vars.$color.bg.neutralWeak,
  fontSize: vars.$fontSize.t2,
  lineHeight: vars.$lineHeight.t2,
});

export const chipRemove = style({
  display: 'grid',
  placeItems: 'center',
  width: '2rem',
  height: '2rem',
  border: 0,
  borderRadius: vars.$radius.full,
  background: 'transparent',
  color: 'inherit',
  cursor: 'pointer',
  selectors: { '&:focus-visible': { outline: focusOutline, outlineOffset: '-2px' } },
});

export const failure = style({
  flex: 1,
  minWidth: '12rem',
  margin: 0,
  color: vars.$color.fg.critical,
  fontSize: vars.$fontSize.t2,
  lineHeight: vars.$lineHeight.t2,
});

export const footer = style({
  flexDirection: 'row',
  flexWrap: 'wrap',
  alignItems: 'center',
  justifyContent: 'flex-end',
  gap: vars.$dimension.x2,
});
