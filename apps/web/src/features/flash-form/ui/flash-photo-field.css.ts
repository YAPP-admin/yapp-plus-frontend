/** SEED 사진 미리보기 위에 교체·삭제 버튼의 터치 영역과 포커스를 표시합니다. */
import { vars } from '@seed-design/css/vars';
import { style } from '@vanilla-extract/css';

export const row = style({ selectors: { '&&': { overflow: 'visible' } } });

export const replace = style({
  width: '100%',
  height: '100%',
  padding: 0,
  border: 0,
  borderRadius: 'inherit',
  background: 'transparent',
  cursor: 'pointer',
  selectors: {
    '&:focus-visible': { outline: `2px solid ${vars.$color.stroke.focusRing}`, outlineOffset: 2 },
  },
});

export const remove = style({
  selectors: {
    '&&, &&:hover, &&:active': {
      backgroundColor: vars.$color.bg.neutralSolid,
      color: vars.$color.fg.onNeutralSolid,
      boxShadow: `0 0 0 2px ${vars.$color.bg.layerDefault}`,
    },
    '&::after': {
      content: '""',
      position: 'absolute',
      inset: `calc(-1 * ${vars.$dimension.x3})`,
    },
  },
});
