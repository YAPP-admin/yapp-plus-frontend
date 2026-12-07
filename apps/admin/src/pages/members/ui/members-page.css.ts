import { style } from '@vanilla-extract/css';
import { vars } from '@seed-design/css/vars';

export const page = style({
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 1fr)',
  width: 'min(100%, 72rem)',
  gap: vars.$dimension.x4,
  marginInline: 'auto',
  padding: `${vars.$dimension.x12} ${vars.$dimension.x6}`,
});

export const filters = style({
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 12rem), 1fr))',
  gap: vars.$dimension.x4,
});

export const placeholder = style({
  margin: 0,
  paddingBlock: vars.$dimension.x8,
  borderTop: `1px solid ${vars.$color.stroke.neutralMuted}`,
  color: vars.$color.fg.neutralMuted,
  fontSize: vars.$fontSize.t4,
});

export const loading = style({
  display: 'block',
  paddingBlock: vars.$dimension.x8,
  color: vars.$color.fg.neutralMuted,
});

export const error = style({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: vars.$dimension.x3,
  paddingBlock: vars.$dimension.x6,
  color: vars.$color.fg.criticalContrast,
});

export const tab = style({
  display: 'inline-flex',
  alignItems: 'center',
  minHeight: '2.75rem',
  color: vars.$color.fg.neutralMuted,
  textUnderlineOffset: '0.25em',
  touchAction: 'manipulation',
  selectors: {
    '&[aria-current="page"]': { color: vars.$color.fg.neutral, fontWeight: vars.$fontWeight.bold },
    '&:focus-visible': {
      outline: `2px solid ${vars.$color.stroke.neutralContrast}`,
      outlineOffset: '0.125rem',
    },
  },
});
