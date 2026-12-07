/** 본문 서식 도구와 링크 입력 영역의 스타일을 정의한다. */
import { style } from '@vanilla-extract/css';
import { vars } from '@seed-design/css/vars';

export const toolbar = style({
  border: 0,
  margin: 0,
  minWidth: 0,
  display: 'flex',
  flexWrap: 'wrap',
  gap: vars.$dimension.x1,
  padding: `${vars.$dimension.x1} ${vars.$dimension.x2}`,
  borderBottom: `1px solid ${vars.$color.stroke.neutralMuted}`,
  background: vars.$color.bg.layerFloating,
});

export const control = style({
  minHeight: 44,
  minWidth: 44,
  padding: `${vars.$dimension.x2} ${vars.$dimension.x3}`,
  border: '1px solid transparent',
  borderRadius: vars.$radius.r1_5,
  background: 'transparent',
  color: vars.$color.fg.neutral,
  fontSize: vars.$fontSize.t4,
  lineHeight: vars.$lineHeight.t4,
  cursor: 'pointer',
  selectors: {
    '&:hover': { background: vars.$color.bg.layerFloating },
    '&[aria-pressed="true"]': {
      background: vars.$color.bg.informativeWeak,
      borderColor: vars.$color.stroke.informativeSolid,
      color: vars.$color.fg.informativeContrast,
    },
    '&:focus-visible': {
      outline: `2px solid ${vars.$color.stroke.neutralContrast}`,
      outlineOffset: -2,
    },
    '&:disabled': { opacity: 0.35, cursor: 'default' },
  },
});

export const linkRow = style({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: vars.$dimension.x2,
  padding: vars.$dimension.x3,
  borderBottom: `1px solid ${vars.$color.stroke.neutralMuted}`,
});

export const toolButton = style([
  control,
  {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 0,
    minWidth: 27,
    minHeight: 27,
    borderRadius: vars.$radius.r1,
    fontSize: vars.$fontSize.t2,
    lineHeight: vars.$lineHeight.t2,
    color: vars.$color.fg.neutralMuted,
    '@media': { '(pointer: coarse)': { minWidth: 44, minHeight: 44 } },
  },
]);
export const separator = style({
  width: 1,
  height: 16,
  marginInline: vars.$dimension.x1,
  alignSelf: 'center',
  background: vars.$color.stroke.neutralMuted,
});
