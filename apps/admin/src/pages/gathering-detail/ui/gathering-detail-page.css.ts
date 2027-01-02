/** 소모임 상세의 요약 카드와 주차 표 스타일입니다. 좁은 화면에서는 표만 가로로 스크롤합니다. */
import { globalStyle, style } from '@vanilla-extract/css';
import { vars } from '@seed-design/css/vars';

const NARROW = 'screen and (max-width: 42rem)';

export const page = style({
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 1fr)',
  width: 'min(100%, 72rem)',
  gap: vars.$dimension.x6,
  marginInline: 'auto',
  padding: `${vars.$dimension.x8} ${vars.$dimension.x6} ${vars.$dimension.x12}`,
  '@media': { [NARROW]: { paddingInline: vars.$dimension.x4 } },
});

export const backLink = style({
  display: 'inline-flex',
  alignItems: 'center',
  justifySelf: 'start',
  gap: vars.$dimension.x1,
  color: vars.$color.fg.neutralMuted,
  fontSize: vars.$fontSize.t3,
  lineHeight: vars.$lineHeight.t3,
  textDecoration: 'none',
  selectors: {
    '&:hover': { textDecoration: 'underline' },
    '&:focus-visible': {
      outline: `2px solid ${vars.$color.stroke.neutralContrast}`,
      outlineOffset: '2px',
    },
  },
});

export const header = style({
  display: 'flex',
  alignItems: 'flex-start',
  justifyContent: 'space-between',
  gap: vars.$dimension.x4,
});

export const title = style({ overflowWrap: 'anywhere', outline: 'none' });

export const summary = style({
  display: 'grid',
  gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
  gap: vars.$dimension.x3,
  margin: 0,
  '@media': { [NARROW]: { gridTemplateColumns: '1fr' } },
});

export const summaryItem = style({
  display: 'grid',
  gap: vars.$dimension.x2,
  padding: vars.$dimension.x4,
  border: `1px solid ${vars.$color.stroke.neutralMuted}`,
  borderRadius: vars.$radius.r3,
  background: vars.$color.bg.layerFloating,
});

export const summaryLabel = style({
  color: vars.$color.fg.neutralMuted,
  fontSize: vars.$fontSize.t2,
  fontWeight: vars.$fontWeight.medium,
  lineHeight: vars.$lineHeight.t2,
});

export const summaryValue = style({
  margin: 0,
  fontSize: vars.$fontSize.t8,
  fontWeight: vars.$fontWeight.bold,
  lineHeight: vars.$lineHeight.t8,
});

export const tableRegion = style({
  overflowX: 'auto',
  border: `1px solid ${vars.$color.stroke.neutralMuted}`,
  borderRadius: vars.$radius.r3,
  background: vars.$color.bg.layerFloating,
  selectors: {
    '&:focus-visible': {
      outline: `2px solid ${vars.$color.stroke.neutralContrast}`,
      outlineOffset: '2px',
    },
  },
});

export const table = style({
  width: '100%',
  minWidth: '40rem',
  borderCollapse: 'collapse',
  fontSize: vars.$fontSize.t2,
  lineHeight: vars.$lineHeight.t2,
  textAlign: 'left',
  whiteSpace: 'nowrap',
});

globalStyle(`${table} th, ${table} td`, {
  height: '2.75rem',
  paddingInline: vars.$dimension.x3,
  borderBottom: `1px solid ${vars.$color.stroke.neutralMuted}`,
  color: vars.$color.fg.neutralMuted,
});
globalStyle(`${table} tbody tr:last-child > *`, { borderBottom: 0 });
globalStyle(`${table} thead th`, {
  fontWeight: vars.$fontWeight.medium,
});
globalStyle(`${table} tbody th`, {
  color: vars.$color.fg.neutral,
  fontWeight: vars.$fontWeight.bold,
});

export const error = style({
  display: 'grid',
  justifyItems: 'center',
  gap: vars.$dimension.x3,
  padding: vars.$dimension.x12,
  color: vars.$color.fg.neutralMuted,
});

/** 버튼의 클릭 영역을 행 전체로 넓혀 마우스로는 행 어디든, 키보드로는 버튼으로 엽니다. */
export const openableRow = style({
  position: 'relative',
  selectors: {
    '&:hover': { background: vars.$color.bg.neutralWeak },
    '&[data-open]': { background: vars.$color.bg.brandWeak },
  },
});

export const openButton = style({
  padding: 0,
  border: 0,
  background: 'transparent',
  color: 'inherit',
  font: 'inherit',
  cursor: 'pointer',
  selectors: {
    '&::after': { content: '""', position: 'absolute', inset: 0 },
    '&:focus-visible': { outline: 'none' },
    '&:focus-visible::after': {
      outline: `2px solid ${vars.$color.stroke.neutralContrast}`,
      outlineOffset: '-2px',
    },
  },
});

export const postedAt = style({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
});

export const visuallyHidden = style({
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  clipPath: 'inset(50%)',
});
