/** 소모임 목록의 탭·검색·표 스타일입니다. 좁은 화면에서는 표만 가로로 스크롤합니다. */
import { globalStyle, style } from '@vanilla-extract/css';
import { vars } from '@seed-design/css/vars';

const focusOutline = `2px solid ${vars.$color.stroke.neutralContrast}`;

export const page = style({
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 1fr)',
  width: 'min(100%, 72rem)',
  gap: vars.$dimension.x5,
  marginInline: 'auto',
  padding: `${vars.$dimension.x8} ${vars.$dimension.x6} ${vars.$dimension.x12}`,
  '@media': { 'screen and (max-width: 42rem)': { paddingInline: vars.$dimension.x4 } },
});

export const toolbar = style({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'flex-end',
  justifyContent: 'space-between',
  gap: vars.$dimension.x4,
});

export const tabs = style({ display: 'flex', gap: vars.$dimension.x2, outline: 'none' });

export const tab = style({
  minHeight: '2.5rem',
  paddingInline: vars.$dimension.x4,
  border: `1px solid ${vars.$color.stroke.neutralSolid}`,
  borderRadius: vars.$radius.full,
  background: 'transparent',
  color: vars.$color.fg.neutralMuted,
  fontSize: vars.$fontSize.t3,
  fontWeight: vars.$fontWeight.bold,
  lineHeight: vars.$lineHeight.t3,
  cursor: 'pointer',
  selectors: {
    '&[aria-pressed="true"]': {
      borderColor: vars.$color.bg.neutralSolid,
      background: vars.$color.bg.neutralSolid,
      color: vars.$color.fg.onNeutralSolid,
    },
    '&:focus-visible': { outline: focusOutline, outlineOffset: '2px' },
  },
});

export const search = style({ width: 'min(100%, 18rem)' });

export const message = style({
  display: 'grid',
  justifyItems: 'center',
  gap: vars.$dimension.x3,
  margin: 0,
  padding: vars.$dimension.x12,
  color: vars.$color.fg.neutralMuted,
});

export const more = style({ justifySelf: 'center' });

export const tableRegion = style({
  overflowX: 'auto',
  border: `1px solid ${vars.$color.stroke.neutralMuted}`,
  borderRadius: vars.$radius.r3,
  background: vars.$color.bg.layerFloating,
  selectors: { '&:focus-visible': { outline: focusOutline, outlineOffset: '2px' } },
});

export const table = style({
  width: '100%',
  minWidth: '52rem',
  tableLayout: 'fixed',
  borderCollapse: 'collapse',
  fontSize: vars.$fontSize.t2,
  lineHeight: vars.$lineHeight.t2,
  textAlign: 'left',
});

globalStyle(`${table} th, ${table} td`, {
  height: '3.125rem',
  padding: `${vars.$dimension.x2} ${vars.$dimension.x4}`,
  borderBottom: `1px solid ${vars.$color.stroke.neutralMuted}`,
  color: vars.$color.fg.neutralMuted,
  overflowWrap: 'anywhere',
});
globalStyle(`${table} tbody tr:last-child > *`, { borderBottom: 0 });
globalStyle(`${table} thead th`, { fontWeight: vars.$fontWeight.medium });
globalStyle(`${table} thead th:nth-child(2)`, { width: '26%' });
globalStyle(`${table} thead th:nth-child(3)`, { width: '26%' });
globalStyle(`${table} tbody th`, {
  color: vars.$color.fg.neutral,
  fontWeight: vars.$fontWeight.bold,
});

/** 링크의 클릭 영역을 행 전체로 넓혀 마우스로는 행 어디든, 키보드로는 링크로 이동합니다. */
export const linkRow = style({
  position: 'relative',
  selectors: { '&:hover': { background: vars.$color.bg.neutralWeak } },
});

export const rowLink = style({
  color: 'inherit',
  textDecoration: 'none',
  selectors: {
    '&::after': { content: '""', position: 'absolute', inset: 0 },
    '&:focus-visible': { outline: 'none' },
    '&:focus-visible::after': { outline: focusOutline, outlineOffset: '-2px' },
  },
});

export const lastCell = style({ textAlign: 'right' });

export const visuallyHidden = style({
  position: 'absolute',
  width: '1px',
  height: '1px',
  overflow: 'hidden',
  clipPath: 'inset(50%)',
  whiteSpace: 'nowrap',
});
