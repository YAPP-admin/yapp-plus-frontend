/** 회식 목록의 피그마 간격과 SEED 색상 토큰을 연결합니다. */
import { vars } from '@seed-design/css/vars';
import { style } from '@vanilla-extract/css';

export const page = style({
  height: '100%',
  background: vars.$color.bg.layerDefault,
  color: vars.$color.fg.neutral,
});

export const listPage = style({
  display: 'flex',
  flexDirection: 'column',
  flexGrow: 1,
  minHeight: 0,
});

export const communityHeader = style({ padding: '20px 20px 0' });

export const communityTabs = style({
  display: 'grid',
  gridTemplateColumns: '1fr 1fr',
  marginTop: '22px',
  borderBottom: `1px solid ${vars.$color.stroke.neutralMuted}`,
});

export const communityTab = style({
  position: 'relative',
  display: 'flex',
  minHeight: '44px',
  alignItems: 'center',
  justifyContent: 'center',
  border: 0,
  background: 'transparent',
  color: vars.$color.fg.neutralSubtle,
  fontSize: vars.$fontSize.t5,
  fontWeight: vars.$fontWeight.bold,
  lineHeight: vars.$lineHeight.t5,
  selectors: {
    '&[data-selected]': { color: vars.$color.fg.neutral },
    '&[data-selected]::after': {
      position: 'absolute',
      right: 0,
      bottom: '-1px',
      left: 0,
      height: '2px',
      background: vars.$color.fg.neutral,
      content: '',
    },
  },
});

export const communityPanel = style({
  minHeight: 0,
  display: 'flex',
  flexDirection: 'column',
  flexGrow: 1,
  selectors: { '&[hidden]': { display: 'none' } },
});

export const preparation = style({
  flexGrow: 1,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: vars.$dimension.x5,
  padding: `0 ${vars.$dimension.x5} ${vars.$dimension.x3_5}`,
});

export const notificationDot = style({
  position: 'absolute',
  top: '8px',
  marginLeft: '42px',
  width: '6px',
  height: '6px',
  borderRadius: vars.$radius.full,
  background: vars.$color.fg.brand,
});

export const listContent = style({ flexGrow: 1, minHeight: 0, padding: '12px 20px 14px' });

export const filterList = style({
  display: 'flex',
  gap: vars.$dimension.x2,
  margin: 0,
  padding: '0 0 4px',
  listStyle: 'none',
  overflowX: 'auto',
  scrollbarWidth: 'none',
});

export const filterButton = style({
  minWidth: '48px',
  height: '36px',
  padding: `0 ${vars.$dimension.x3_5}`,
  border: 0,
  borderRadius: vars.$radius.full,
  background: vars.$color.bg.neutralWeak,
  color: vars.$color.fg.neutral,
  fontSize: vars.$fontSize.t4,
  fontWeight: vars.$fontWeight.medium,
  lineHeight: vars.$lineHeight.t4,
  whiteSpace: 'nowrap',
});

export const filterButtonSelected = style({
  background: vars.$color.bg.neutralSolid,
  color: vars.$color.fg.onNeutralSolid,
});

export const diningList = style({ margin: 0, padding: 0, listStyle: 'none' });

export const diningCard = style({
  display: 'flex',
  width: '100%',
  flexDirection: 'column',
  gap: vars.$dimension.x2_5,
  padding: `${vars.$dimension.x4} 0`,
  border: 0,
  borderBottom: `1px solid ${vars.$color.stroke.neutralMuted}`,
  background: 'transparent',
  color: 'inherit',
  textAlign: 'left',
  textDecoration: 'none',
});

export const deadlineChip = style({
  width: 'fit-content',
  minHeight: '20px',
  padding: '2px 6px',
  borderRadius: vars.$radius.r1,
  background: vars.$color.bg.brandWeak,
  color: vars.$color.fg.brandContrast,
  fontSize: vars.$fontSize.t1,
  fontWeight: vars.$fontWeight.bold,
  lineHeight: vars.$lineHeight.t1,
});

export const deadlineChipClosed = style({
  background: vars.$color.bg.neutralWeak,
  color: vars.$color.fg.neutralMuted,
});

export const cardMeta = style({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: vars.$dimension.x2,
});

export const calendarMeta = style({
  display: 'flex',
  minWidth: 0,
  alignItems: 'center',
  gap: vars.$dimension.x1,
});

export const calendarIcon = style({
  width: '14px',
  height: '14px',
  flex: '0 0 auto',
  color: vars.$color.fg.neutralSubtle,
});

/** 필터 묶음의 의미는 유지하고 브라우저 기본 테두리·여백만 제거합니다. */
export const filterGroup = style({ border: 0, padding: 0, margin: 0, minWidth: 0 });

export const filterLegend = style({
  position: 'absolute',
  width: 1,
  height: 1,
  padding: 0,
  overflow: 'hidden',
  clipPath: 'inset(50%)',
  whiteSpace: 'nowrap',
});
