import { vars } from '@seed-design/css/vars';
import { style } from '@vanilla-extract/css';

export const backdrop = style({
  background: vars.$color.bg.overlay,
  backdropFilter: 'blur(3px)',
});

export const positioner = style({ padding: vars.$dimension.x4 });

export const dialog = style({
  display: 'flex',
  flexDirection: 'column',
  width: 'min(660px, calc(100vw - 32px))',
  height: 'min(853px, calc(100dvh - 32px))',
  maxWidth: 'none',
  maxHeight: 'calc(100dvh - 32px)',
  overflow: 'hidden',
  border: `1px solid ${vars.$color.stroke.neutralMuted}`,
  borderRadius: vars.$radius.r4,
  background: vars.$color.bg.layerFloating,
  color: vars.$color.fg.neutral,
  boxShadow: vars.$shadow.s3,
});

export const dialogHeader = style({
  position: 'relative',
  display: 'flex',
  flexShrink: 0,
  alignItems: 'flex-start',
  justifyContent: 'space-between',
  minHeight: 120,
  padding: `${vars.$dimension.x6} ${vars.$dimension.x7} ${vars.$dimension.x5}`,
  borderBottom: `1px solid ${vars.$color.stroke.neutralMuted}`,
});

export const dialogEyebrow = style({
  margin: 0,
  color: vars.$color.fg.informativeContrast,
  fontSize: vars.$fontSize.t2,
  fontWeight: vars.$fontWeight.bold,
  lineHeight: vars.$lineHeight.t2,
});

export const dialogTitle = style({
  margin: `${vars.$dimension.x2} 0 0`,
  color: vars.$color.fg.neutral,
  fontSize: vars.$fontSize.t6,
  fontWeight: vars.$fontWeight.bold,
  lineHeight: vars.$lineHeight.t6,
});

export const dialogDescription = style({
  margin: `${vars.$dimension.x2} 0 0`,
  color: vars.$color.fg.neutralMuted,
  fontSize: vars.$fontSize.t2,
  lineHeight: vars.$lineHeight.t2,
});

export const closeButton = style({
  display: 'grid',
  placeItems: 'center',
  width: 24,
  height: 24,
  marginTop: vars.$dimension.x0_5,
  border: 0,
  background: 'transparent',
  color: vars.$color.fg.neutralMuted,
});

export const form = style({ display: 'flex', flex: 1, minHeight: 0, flexDirection: 'column' });

export const body = style({
  display: 'grid',
  flex: 1,
  minHeight: 0,
  overflowY: 'auto',
  padding: `0 ${vars.$dimension.x7}`,
  scrollbarGutter: 'stable',
});

export const section = style({
  display: 'grid',
  padding: `${vars.$dimension.x5} 0`,
  borderBottom: `1px solid ${vars.$color.stroke.neutralMuted}`,
});

export const stepNumber = style({
  display: 'grid',
  placeItems: 'center',
  width: 23,
  height: 23,
  flexShrink: 0,
  borderRadius: vars.$radius.r1,
  background: vars.$color.bg.informativeWeak,
  color: vars.$color.fg.informativeContrast,
  fontSize: vars.$fontSize.t2,
  fontWeight: vars.$fontWeight.bold,
});
export const stepTitle = style({
  margin: 0,
  fontSize: vars.$fontSize.t2,
  fontWeight: vars.$fontWeight.bold,
  lineHeight: vars.$lineHeight.t2,
});
export const stepDescription = style({
  margin: `${vars.$dimension.spacingY.betweenText} 0 0`,
  color: vars.$color.fg.neutralMuted,
  fontSize: vars.$fontSize.t2,
  lineHeight: vars.$lineHeight.t2,
});
export const fieldLabel = style({
  display: 'block',
  margin: `${vars.$dimension.x4} 0 0`,
  color: vars.$color.fg.neutral,
  fontSize: vars.$fontSize.t2,
  fontWeight: vars.$fontWeight.bold,
});
export const required = style({ color: vars.$color.fg.informativeContrast });

export const roleGroup = style({
  display: 'grid',
  gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
  gap: vars.$dimension.x2,
  marginTop: vars.$dimension.x2,
  '@media': { '(width < 640px)': { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' } },
});
export const roleOption = style({
  display: 'flex',
  minWidth: 0,
  minHeight: 48,
  alignItems: 'center',
  gap: vars.$dimension.x2_5,
  padding: `0 ${vars.$dimension.x3}`,
  border: `1px solid ${vars.$color.stroke.neutralSolid}`,
  borderRadius: vars.$radius.r2,
  background: vars.$color.bg.neutralWeak,
  color: vars.$color.fg.neutral,
  fontSize: vars.$fontSize.t2,
  fontWeight: vars.$fontWeight.bold,
  cursor: 'pointer',
  selectors: {
    '&:focus-within': {
      outline: `2px solid ${vars.$color.stroke.neutralContrast}`,
      outlineOffset: 2,
    },
  },
});
export const roleOptionSelected = style({
  borderColor: vars.$color.stroke.informativeSolid,
  background: vars.$color.bg.informativeWeak,
});
export const optionText = style({ minWidth: 0, flex: 1 });
export const radioMark = style({
  width: 14,
  height: 14,
  flexShrink: 0,
  border: `1px solid ${vars.$color.stroke.neutralSolid}`,
  borderRadius: vars.$radius.full,
});
export const radioMarkSelected = style({
  border: `4px solid ${vars.$color.stroke.informativeSolid}`,
});

export const disciplineFieldLabel = style({
  display: 'flex',
  alignItems: 'baseline',
  gap: vars.$dimension.x2,
  marginTop: vars.$dimension.x4,
  color: vars.$color.fg.neutral,
  fontSize: vars.$fontSize.t2,
  fontWeight: vars.$fontWeight.bold,
});
export const disciplineHint = style({
  color: vars.$color.fg.neutralMuted,
  fontWeight: vars.$fontWeight.regular,
});
export const disciplineRow = style({
  display: 'flex',
  flexWrap: 'wrap',
  columnGap: vars.$dimension.spacingX.betweenChips,
  rowGap: vars.$dimension.x2,
  alignItems: 'center',
  margin: `${vars.$dimension.x2} 0 0`,
  padding: 0,
  border: 0,
});
export const disciplineOption = style({
  height: 29,
  padding: `0 ${vars.$dimension.x2_5}`,
  border: `1px solid ${vars.$color.stroke.neutralSolid}`,
  borderRadius: vars.$radius.r4,
  background: vars.$color.bg.neutralWeak,
  color: vars.$color.fg.neutralMuted,
  fontSize: vars.$fontSize.t2,
  cursor: 'pointer',
});
export const disciplineOptionSelected = style({
  borderColor: vars.$color.stroke.informativeSolid,
  background: vars.$color.bg.informativeWeak,
  color: vars.$color.fg.informativeContrast,
});

export const textareaLabel = style({
  display: 'block',
  marginTop: vars.$dimension.x4,
  color: vars.$color.fg.neutral,
  fontSize: vars.$fontSize.t2,
  fontWeight: vars.$fontWeight.bold,
});
export const textarea = style({
  width: '100%',
  height: 76,
  resize: 'vertical',
  minHeight: 76,
  marginTop: vars.$dimension.x2,
  padding: vars.$dimension.x3,
  border: `1px solid ${vars.$color.stroke.neutralSolid}`,
  borderRadius: vars.$radius.r2,
  background: vars.$color.bg.layerDefault,
  color: vars.$color.fg.neutral,
  font: 'inherit',
  fontSize: `max(1rem, ${vars.$fontSize.t5})`,
  lineHeight: vars.$lineHeight.t5,
});

export const scheduleGroup = style({
  display: 'grid',
  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  gap: vars.$dimension.x2,
  marginTop: vars.$dimension.x4_5,
});
export const scheduleOption = style({
  display: 'flex',
  minWidth: 0,
  minHeight: 52,
  alignItems: 'center',
  gap: vars.$dimension.x2_5,
  padding: `0 ${vars.$dimension.x3}`,
  border: `1px solid ${vars.$color.stroke.neutralSolid}`,
  borderRadius: vars.$radius.r2,
  background: vars.$color.bg.neutralWeak,
  color: vars.$color.fg.neutral,
  textAlign: 'left',
  cursor: 'pointer',
  selectors: {
    '&:focus-within': {
      outline: `2px solid ${vars.$color.stroke.neutralContrast}`,
      outlineOffset: 2,
    },
  },
});
export const scheduleOptionSelected = style({
  borderColor: vars.$color.stroke.informativeSolid,
  background: vars.$color.bg.informativeWeak,
});
export const scheduleIcon = style({
  width: 17,
  height: 17,
  flexShrink: 0,
  color: vars.$color.fg.informative,
});
export const scheduleRadioMark = style({ marginLeft: 'auto' });
export const scheduleText = style({
  display: 'grid',
  minWidth: 0,
  flex: 1,
  gap: vars.$dimension.spacingY.betweenText,
});
export const scheduleTitle = style({
  fontSize: vars.$fontSize.t2,
  fontWeight: vars.$fontWeight.bold,
});
export const scheduleDescription = style({
  color: vars.$color.fg.neutralMuted,
  fontSize: vars.$fontSize.t2,
});
export const datetimeLabel = style({
  color: vars.$color.fg.neutral,
  fontSize: vars.$fontSize.t2,
  fontWeight: vars.$fontWeight.bold,
});
export const datetimeInput = style({
  width: '100%',
  height: 38,
  padding: `0 ${vars.$dimension.x2_5}`,
  border: `1px solid ${vars.$color.stroke.neutralSolid}`,
  borderRadius: vars.$radius.r2,
  background: vars.$color.bg.layerDefault,
  color: vars.$color.fg.neutral,
  font: 'inherit',
  fontSize: `max(1rem, ${vars.$fontSize.t5})`,
  lineHeight: vars.$lineHeight.t5,
});
export const formError = style({
  margin: `${vars.$dimension.x3} 0 0`,
  color: vars.$color.fg.criticalContrast,
  fontSize: vars.$fontSize.t2,
});

export const footer = style({
  display: 'flex',
  flexShrink: 0,
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: vars.$dimension.x3,
  minHeight: 68,
  padding: `${vars.$dimension.x4} ${vars.$dimension.x7}`,
  borderTop: `1px solid ${vars.$color.stroke.neutralMuted}`,
  background: vars.$color.bg.layerDefault,
});
export const recipientCount = style({
  margin: 0,
  color: vars.$color.fg.neutralMuted,
  fontSize: vars.$fontSize.t2,
});
export const cancelButton = style({ height: 36, paddingInline: vars.$dimension.x4 });
export const submitButton = style({ minWidth: 72, height: 36, paddingInline: vars.$dimension.x4 });
export const submitButtonEnabled = style({
  borderColor: vars.$color.bg.neutralSolid,
  background: vars.$color.bg.neutralSolid,
  color: vars.$color.fg.onNeutralSolid,
});

export const visuallyHidden = style({
  position: 'absolute',
  width: 1,
  height: 1,
  padding: 0,
  margin: -1,
  overflow: 'hidden',
  clip: 'rect(0, 0, 0, 0)',
  whiteSpace: 'nowrap',
  border: 0,
});

export const responsive = style({
  '@media': {
    '(width < 640px)': {
      height: 'calc(100dvh - 16px)',
      borderRadius: vars.$radius.r3,
    },
  },
});
