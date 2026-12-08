/** 단일 참석 선택과 제출 버튼을 기존 상세의 SEED 간격에 맞춥니다. */
import { style } from '@vanilla-extract/css';
import { vars } from '@seed-design/css/vars';

export const responseForm = style({
  flex: 1,
  borderTop: `8px solid ${vars.$color.bg.layerBasement}`,
});
export const responseBody = style({
  padding: `18px ${vars.$dimension.x5} ${vars.$dimension.x5}`,
  flex: 1,
});
export const responseNotice = style({
  marginTop: vars.$dimension.x4,
  padding: `${vars.$dimension.x3} ${vars.$dimension.x3_5}`,
  borderRadius: vars.$radius.r2_5,
  background: vars.$color.bg.neutralWeak,
});
export const responseFooter = style({
  position: 'sticky',
  bottom: 0,
  padding: `${vars.$dimension.x3} ${vars.$dimension.x5}`,
  borderTop: `1px solid ${vars.$color.stroke.neutralSubtle}`,
  background: vars.$color.bg.layerDefault,
});
export const responseSubmit = style({ width: '100%', minHeight: '52px' });
export const responseChoices = style({
  minHeight: '48px',
});

export const responseChoice = style({
  display: 'flex',
  alignItems: 'center',
  minHeight: '48px',
  justifyContent: 'center',
  color: vars.$color.fg.neutralMuted,
  fontSize: vars.$fontSize.t4,
  fontWeight: vars.$fontWeight.medium,
  border: `1px solid ${vars.$color.stroke.neutralMuted}`,
  borderRadius: vars.$radius.r3,
  selectors: {
    '&[data-checked]': {
      color: vars.$color.fg.brand,
      fontWeight: vars.$fontWeight.bold,
      background: vars.$color.bg.brandWeak,
      borderColor: vars.$color.fg.brand,
    },
    '&:focus-within': {
      outline: `2px solid ${vars.$color.stroke.focusRing}`,
      outlineOffset: '2px',
    },
  },
});

export const responseChoiceLabel = style({ color: 'inherit', font: 'inherit' });

export const responseNoticeIcon = style({
  flexShrink: 0,
  '@media': { '(prefers-color-scheme: dark)': { filter: 'invert(1)' } },
});
