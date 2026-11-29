/** 금액 입력과 명단 요약의 배치입니다. 입력 필드와 타이포그래피는 SEED를 사용합니다. */
import { vars } from '@seed-design/css/vars';
import { style } from '@vanilla-extract/css';

export const summary = style({
  display: 'flex',
  alignItems: 'center',
  gap: vars.$dimension.x3,
  padding: '14px 16px',
  border: 0,
  borderRadius: vars.$radius.r3,
  background: vars.$color.bg.neutralWeak,
  color: vars.$color.fg.neutral,
  textAlign: 'left',
  selectors: {
    '&:focus-visible': { outline: `2px solid ${vars.$color.fg.brand}`, outlineOffset: 2 },
  },
});
export const characters = style({ display: 'block', flexShrink: 0 });

export const lockNotice = style({ padding: '14px 16px 0' });
