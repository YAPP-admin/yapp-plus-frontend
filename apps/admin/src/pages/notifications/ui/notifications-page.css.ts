import { style } from '@vanilla-extract/css';
import { breakpoints } from '@seed-design/css/breakpoints';
import { vars } from '@seed-design/css/vars';

const narrowScreen = `(width < ${breakpoints.lg}px)`;

export const page = style({
  display: 'grid',
  width: 'min(100%, 75rem)',
  marginInline: 'auto',
  padding: `${vars.$dimension.x12} ${vars.$dimension.x10} 100px`,
  '@media': {
    [narrowScreen]: {
      padding: `${vars.$dimension.x8} ${vars.$dimension.x4} 80px`,
    },
  },
});

export const historySection = style({
  display: 'grid',
  gap: vars.$dimension.x3_5,
  marginTop: vars.$dimension.x10,
});

export const historyHeader = style({
  display: 'flex',
  alignItems: 'flex-end',
  justifyContent: 'space-between',
  gap: vars.$dimension.x4,
  minHeight: 82,
  paddingInline: 1,
});

export const historyHeading = style({ display: 'grid', gap: vars.$dimension.x1_5 });

export const historyTitle = style({
  margin: 0,
  color: vars.$color.fg.neutral,
  fontSize: vars.$fontSize.t5,
  fontWeight: vars.$fontWeight.bold,
  lineHeight: vars.$lineHeight.t5,
});

export const historyDescription = style({
  margin: 0,
  color: vars.$color.fg.neutralMuted,
  fontSize: vars.$fontSize.t1,
  fontWeight: vars.$fontWeight.regular,
  lineHeight: vars.$lineHeight.t1,
});

export const historyCount = style({
  margin: 0,
  color: vars.$color.fg.neutralMuted,
  fontSize: vars.$fontSize.t1,
  fontWeight: vars.$fontWeight.regular,
  lineHeight: vars.$lineHeight.t1,
  whiteSpace: 'nowrap',
});

export const historyCountStrong = style({
  color: vars.$color.fg.neutral,
  fontWeight: vars.$fontWeight.bold,
});

export const historyCard = style({
  display: 'grid',
  gridTemplateRows: '42px auto',
  minHeight: 445,
  overflow: 'hidden',
  border: `1px solid ${vars.$color.stroke.neutralMuted}`,
  borderRadius: vars.$radius.r3,
  background: vars.$color.bg.layerFloating,
});

export const tableHeader = style({
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 1fr) 244px 211px 122px 56px',
  alignItems: 'center',
  gap: 0,
  paddingInline: vars.$dimension.x5,
  borderBottom: `1px solid ${vars.$color.stroke.neutralMuted}`,
  background: vars.$color.bg.layerDefault,
  '@media': {
    [narrowScreen]: {
      gridTemplateColumns: 'minmax(180px, 1fr) 150px 135px 80px 44px',
      minWidth: 640,
    },
  },
});

export const tableHeaderRow = style({ display: 'contents' });

export const tableHeaderCell = style({
  color: vars.$color.fg.neutralMuted,
  fontSize: vars.$fontSize.t1,
  fontWeight: vars.$fontWeight.regular,
  lineHeight: vars.$lineHeight.t1,
});

export const tableBody = style({
  display: 'grid',
  minHeight: 401,
});

export const statusState = style({
  display: 'flex',
  minHeight: 401,
  alignItems: 'center',
  justifyContent: 'center',
  gap: vars.$dimension.x3,
  padding: `${vars.$dimension.x10} ${vars.$dimension.x5}`,
  color: vars.$color.fg.neutralMuted,
  fontSize: vars.$fontSize.t1,
  lineHeight: vars.$lineHeight.t1,
  textAlign: 'center',
});

export const loadMoreSentinel = style({
  minHeight: 1,
  color: vars.$color.fg.neutralMuted,
  fontSize: vars.$fontSize.t1,
  lineHeight: vars.$lineHeight.t1,
  textAlign: 'center',
});

export const tableRow = style({
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 1fr) 244px 211px 122px 56px',
  minHeight: 69,
  borderBottom: `1px solid ${vars.$color.stroke.neutralMuted}`,
  '@media': {
    [narrowScreen]: {
      gridTemplateColumns: 'minmax(180px, 1fr) 150px 135px 80px 44px',
      minWidth: 640,
    },
  },
});

export const tableCell = style({
  display: 'flex',
  minWidth: 0,
  alignItems: 'center',
  paddingInline: vars.$dimension.x4,
});

export const contentCell = style({
  gap: vars.$dimension.x3,
});

export const notificationIcon = style({
  display: 'grid',
  placeItems: 'center',
  width: 30,
  height: 30,
  flexShrink: 0,
  border: `1px solid ${vars.$color.stroke.neutralMuted}`,
  borderRadius: vars.$radius.r2,
  background: vars.$color.bg.neutralWeak,
  color: vars.$color.fg.neutralMuted,
});

export const notificationTitle = style({
  minWidth: 0,
  overflow: 'hidden',
  color: vars.$color.fg.neutral,
  fontSize: vars.$fontSize.t1,
  fontWeight: vars.$fontWeight.regular,
  lineHeight: vars.$lineHeight.t1,
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});

export const cellText = style({
  overflow: 'hidden',
  color: vars.$color.fg.neutralMuted,
  fontSize: vars.$fontSize.t1,
  lineHeight: vars.$lineHeight.t1,
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});

export const statusBadge = style({
  display: 'inline-flex',
  alignItems: 'center',
  gap: vars.$dimension.x1,
  height: 22,
  paddingInline: vars.$dimension.x2,
  borderRadius: vars.$radius.r1,
  fontSize: vars.$fontSize.t1,
  fontWeight: vars.$fontWeight.bold,
  lineHeight: vars.$lineHeight.t1,
  whiteSpace: 'nowrap',
});

export const statusBadgeScheduled = style({
  background: vars.$color.bg.informativeWeak,
  color: vars.$color.fg.informativeContrast,
});

export const statusBadgeCompleted = style({
  background: vars.$color.bg.positiveWeak,
  color: vars.$color.fg.positiveContrast,
});

export const statusBadgeFailed = style({
  background: vars.$color.bg.criticalWeak,
  color: vars.$color.fg.criticalContrast,
});

export const statusDot = style({
  width: 5,
  height: 5,
  flexShrink: 0,
  borderRadius: 2.5,
  background: 'currentColor',
});

export const rowActionCell = style({
  position: 'relative',
  justifyContent: 'center',
  paddingInline: 0,
});

export const rowAction = style({
  display: 'grid',
  placeItems: 'center',
  width: 27,
  height: 27,
  border: `1px solid ${vars.$color.stroke.neutralSolid}`,
  borderRadius: vars.$radius.r2,
  background: vars.$color.bg.neutralWeak,
  color: vars.$color.fg.neutral,
});

export const cancelMenu = style({
  position: 'absolute',
  top: 52,
  right: 8,
  zIndex: 1,
  width: 105,
  padding: vars.$dimension.x1,
  border: `1px solid ${vars.$color.stroke.neutralMuted}`,
  borderRadius: vars.$radius.r2,
  background: vars.$color.bg.layerFloating,
  boxShadow: vars.$shadow.s2,
});

export const cancelMenuItem = style({
  width: '100%',
  height: 30,
  paddingInline: vars.$dimension.x2,
  border: 0,
  borderRadius: vars.$radius.r1,
  background: 'transparent',
  color: vars.$color.fg.criticalContrast,
  fontSize: vars.$fontSize.t1,
  lineHeight: vars.$lineHeight.t1,
  textAlign: 'left',
});

export const listActionRow = style({
  position: 'fixed',
  right: 32,
  bottom: 32,
  zIndex: 10,
  display: 'flex',
  justifyContent: 'flex-end',
  '@media': {
    [narrowScreen]: {
      right: 16,
      bottom: 16,
    },
  },
});

export const emptyState = style({
  display: 'grid',
  placeItems: 'center',
  minHeight: 401,
  padding: `${vars.$dimension.x10} ${vars.$dimension.x5}`,
});

export const emptyContent = style({
  display: 'grid',
  justifyItems: 'center',
  alignContent: 'center',
});

export const emptyIllustration = style({
  position: 'relative',
  width: 112,
  height: 96,
});

export const illustrationOrbit = style({
  position: 'absolute',
  top: 10,
  left: 18,
  width: 76,
  height: 76,
  border: '1px solid #2b2f38',
  borderRadius: vars.$radius.full,
});

export const illustrationTiltedOrbit = style({
  position: 'absolute',
  top: 19,
  left: 7,
  width: 98,
  height: 58,
  transform: 'rotate(-18deg)',
  border: '1px solid #2b2f38',
  borderRadius: 38,
});

export const illustrationDotTop = style({
  position: 'absolute',
  top: 11,
  left: 93,
  width: 4,
  height: 4,
  borderRadius: 2,
  background: '#5b8cff',
});

export const illustrationDotBottom = style({
  position: 'absolute',
  top: 78,
  left: 8,
  width: 3,
  height: 3,
  borderRadius: 1.5,
  opacity: 0.55,
  background: '#5b8cff',
});

export const illustrationIconBox = style({
  position: 'absolute',
  top: 23,
  left: 31,
  display: 'grid',
  placeItems: 'center',
  width: 50,
  height: 50,
  border: '1px solid #333842',
  borderRadius: 15,
  background: 'linear-gradient(145deg, #252830 6.17%, #191a1e 93.83%)',
  boxShadow: '0 14px 14px rgba(0, 0, 0, 0.25)',
});

export const emptyTitle = style({
  margin: `${vars.$dimension.x4} 0 0`,
  color: vars.$color.fg.neutral,
  fontSize: vars.$fontSize.t5,
  fontWeight: vars.$fontWeight.bold,
  lineHeight: vars.$lineHeight.t5,
});

export const emptyDescription = style({
  margin: `${vars.$dimension.x2} 0 0`,
  color: vars.$color.fg.neutralMuted,
  fontSize: vars.$fontSize.t1,
  fontWeight: vars.$fontWeight.regular,
  lineHeight: vars.$lineHeight.t1,
});

export const sendButton = style({
  display: 'inline-flex',
  gap: vars.$dimension.x2,
  height: 50,
  paddingInline: vars.$dimension.x5,
  border: 0,
  borderRadius: vars.$radius.full,
  background: vars.$color.bg.neutralSolid,
  color: vars.$color.fg.onNeutralSolid,
  boxShadow: vars.$shadow.s2,
  fontSize: vars.$fontSize.t2,
  fontWeight: vars.$fontWeight.bold,
  lineHeight: vars.$lineHeight.t2,
});
