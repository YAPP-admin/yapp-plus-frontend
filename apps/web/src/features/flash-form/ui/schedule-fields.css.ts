/** 작은 화면에서도 날짜와 시간을 한 행에 배치하고 선택기의 상태를 구분합니다. */
import { vars } from '@seed-design/css/vars';
import { style } from '@vanilla-extract/css';

export const trigger = style({
  paddingInline: `clamp(${vars.$dimension.x2}, 4vw, ${vars.$dimension.x4})`,
  borderRadius: vars.$radius.r3,
  border: `1px solid ${vars.$color.stroke.neutralWeak}`,
  background: vars.$color.bg.layerDefault,
  color: vars.$color.fg.neutralMuted,
  ':disabled': { background: vars.$color.bg.disabled, color: vars.$color.fg.disabled },
  ':focus-visible': { outline: `2px solid ${vars.$color.stroke.neutralContrast}` },
  selectors: { '&[data-invalid="true"]': { borderColor: vars.$color.stroke.criticalSolid } },
});

export const error = style({ gridColumn: '1 / -1', order: 1, wordBreak: 'keep-all' });
