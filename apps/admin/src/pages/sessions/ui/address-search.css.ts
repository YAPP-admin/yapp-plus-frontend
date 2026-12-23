/** SEED 입력·버튼과 주소 결과 목록의 배치, 긴 주소 줄바꿈을 정의합니다. */
import { style } from '@vanilla-extract/css';
import { vars } from '@seed-design/css/vars';

export const root = style({ display: 'grid', gap: vars.$dimension.x3, minWidth: 0 });
export const searchRow = style({
  display: 'flex',
  alignItems: 'flex-end',
  gap: vars.$dimension.x2,
});
export const field = style({ flex: 1, minWidth: 0 });
export const hint = style({
  margin: 0,
  fontSize: vars.$fontSize.t3,
  lineHeight: vars.$lineHeight.t3,
  color: vars.$color.fg.neutralMuted,
});
export const selection = style({
  display: 'grid',
  gap: vars.$dimension.x1,
  padding: vars.$dimension.x4,
  borderRadius: vars.$radius.r3,
  background: vars.$color.bg.neutralWeak,
  color: vars.$color.fg.neutral,
  overflowWrap: 'anywhere',
});
export const selectionHeading = style({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  flexWrap: 'wrap',
  gap: vars.$dimension.x2,
});
export const clearButton = style({ minHeight: 48 });
export const resultText = style({ display: 'grid', gap: vars.$dimension.x1, minWidth: 0 });

// 안내 두 줄과 재시도 버튼을 한 행에 배치해 과도한 여백 없이 높이를 유지합니다.
export const status = style({
  display: 'flex',
  alignItems: 'center',
  gap: vars.$dimension.x2,
  minHeight: 40,
});
export const statusMessage = style({
  margin: 0,
  flex: 1,
  minWidth: 0,
  fontSize: vars.$fontSize.t3,
  lineHeight: vars.$lineHeight.t3,
  color: vars.$color.fg.neutralMuted,
  overflowWrap: 'anywhere',
});
export const results = style({
  display: 'grid',
  listStyle: 'none',
  margin: 0,
  padding: 0,
  border: `1px solid ${vars.$color.stroke.neutralMuted}`,
  borderRadius: vars.$radius.r3,
  overflow: 'hidden',
});
export const result = style({
  display: 'flex',
  width: '100%',
  minHeight: 48,
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: vars.$dimension.x3,
  padding: vars.$dimension.x4,
  border: 0,
  textAlign: 'left',
  font: 'inherit',
  color: vars.$color.fg.neutral,
  background: vars.$color.bg.layerDefault,
  cursor: 'pointer',
  overflowWrap: 'anywhere',
  selectors: {
    '&[aria-pressed="true"]': { background: vars.$color.bg.neutralWeak },
    '&:focus-visible': {
      outline: `2px solid ${vars.$color.stroke.neutralContrast}`,
      outlineOffset: -3,
    },
    '&:disabled': { cursor: 'default', opacity: 0.5 },
  },
  '@media': {
    '(hover: hover) and (pointer: fine)': {
      selectors: { '&:hover': { background: vars.$color.bg.neutralWeak } },
    },
  },
});
export const badge = style({
  flexShrink: 0,
  fontSize: vars.$fontSize.t3,
  lineHeight: vars.$lineHeight.t3,
  color: vars.$color.fg.neutralMuted,
});
export const pages = style({
  display: 'flex',
  justifyContent: 'center',
  alignItems: 'center',
  gap: vars.$dimension.x4,
});
