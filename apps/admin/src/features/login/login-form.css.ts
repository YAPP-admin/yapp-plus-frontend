import { vars } from '@seed-design/css/vars';
import { style } from '@vanilla-extract/css';

export const page = style({
  minHeight: '100dvh',
  padding: `clamp(80px, 31.944vh, 345px) ${vars.$dimension.x6} ${vars.$dimension.x12}`,
  background: vars.$color.bg.layerDefault,
  color: vars.$color.fg.neutral,
  '@media': { '(max-width: 767px)': { paddingTop: vars.$dimension.x16 } },
});

export const layout = style({
  display: 'grid',
  gridTemplateColumns: '250px minmax(0, 402px)',
  columnGap: 'clamp(48px, 23.403vw, 337px)',
  maxWidth: '1058px',
  marginInline: 'auto',
  alignItems: 'start',
  '@media': {
    '(max-width: 1100px)': { columnGap: vars.$dimension.x12, justifyContent: 'center' },
    '(max-width: 767px)': { gridTemplateColumns: 'minmax(0, 402px)', rowGap: vars.$dimension.x12 },
  },
});

export const brand = style({
  margin: 0,
  fontSize: '100px',
  fontWeight: vars.$fontWeight.bold,
  lineHeight: 1.5,
  letterSpacing: '0.57px',
  textAlign: 'center',
  '@media': { '(max-width: 767px)': { fontSize: '64px' } },
});

export const brandSubtitle = style({
  display: 'block',
  marginTop: '-33px',
  fontSize: '50px',
  letterSpacing: '0.285px',
  '@media': { '(max-width: 767px)': { marginTop: '-16px', fontSize: '32px' } },
});

export const form = style({ width: '100%', minWidth: 0 });
export const fields = style({ display: 'grid', gap: vars.$dimension.x4 });
export const field = style({ display: 'grid', gap: vars.$dimension.x1_5 });
export const label = style({
  color: vars.$color.fg.neutralMuted,
  fontSize: vars.$fontSize.t3,
  fontWeight: vars.$fontWeight.medium,
  lineHeight: vars.$lineHeight.t3,
  letterSpacing: '-0.28px',
});

export const input = style({
  width: '100%',
  minWidth: 0,
  height: '44px',
  padding: `${vars.$dimension.x2_5} ${vars.$dimension.x3_5}`,
  border: '1px solid transparent',
  borderRadius: vars.$radius.r2,
  background: vars.$color.bg.neutralWeak,
  color: vars.$color.fg.neutral,
  fontSize: vars.$fontSize.t4,
  lineHeight: vars.$lineHeight.t4,
  letterSpacing: '-0.32px',
  selectors: {
    '&::placeholder': { color: vars.$color.fg.neutralMuted },
    '&:focus-visible': {
      outline: `2px solid ${vars.$color.stroke.neutralContrast}`,
      outlineOffset: '3px',
    },
    '&[aria-invalid="true"]': { borderColor: vars.$color.stroke.criticalSolid },
    '&:disabled': { opacity: 0.6 },
  },
});

export const submit = style({
  selectors: {
    '&&': {
      width: '100%',
      height: '56px',
      marginTop: vars.$dimension.x10,
      borderRadius: vars.$radius.r2,
      background: vars.$color.bg.neutralSolid,
      color: vars.$color.fg.onNeutralSolid,
      fontSize: vars.$fontSize.t5,
      fontWeight: vars.$fontWeight.bold,
    },
    '&&:focus-visible': {
      outline: `2px solid ${vars.$color.stroke.neutralContrast}`,
      outlineOffset: '4px',
    },
    '&&:disabled': { opacity: 0.6 },
  },
});

export const feedback = style({
  minHeight: '24px',
  margin: `${vars.$dimension.x10} 0 0`,
  color: vars.$color.fg.criticalContrast,
  fontSize: vars.$fontSize.t4,
  fontWeight: vars.$fontWeight.medium,
  lineHeight: vars.$lineHeight.t4,
  letterSpacing: '-0.32px',
  textAlign: 'center',
  overflowWrap: 'anywhere',
});

export const fieldError = style({
  margin: 0,
  color: vars.$color.fg.criticalContrast,
  fontSize: vars.$fontSize.t3,
  lineHeight: vars.$lineHeight.t3,
});
