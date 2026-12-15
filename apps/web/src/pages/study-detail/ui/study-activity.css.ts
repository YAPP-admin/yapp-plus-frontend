/** 소모임 활동 도장의 배치와 대기 상태를 정의합니다. */
import { vars } from '@seed-design/css/vars';
import { style } from '@vanilla-extract/css';

export const weeks = style({ listStyleType: '" "', rowGap: vars.$dimension.x4 });

export const emptyStamp = style({ borderRadius: vars.$radius.full });

export const pending = style({
  width: '36px',
  height: '36px',
  boxSizing: 'border-box',
  border: `1px dashed ${vars.$color.stroke.neutralWeak}`,
  borderRadius: vars.$radius.full,
});
