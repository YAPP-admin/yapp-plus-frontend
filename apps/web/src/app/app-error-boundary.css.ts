/** 최종 오류는 PageShell 바깥에 있으므로 뷰포트 높이와 safe-area를 직접 확보한다. */
import { vars } from '@seed-design/css/vars';
import { style } from '@vanilla-extract/css';

export const recovery = style({
  display: 'flex',
  flexDirection: 'column',
  minHeight: '100dvh',
  boxSizing: 'border-box',
  backgroundColor: vars.$color.bg.layerDefault,
  paddingTop: 'var(--seed-safe-area-top, env(safe-area-inset-top, 0px))',
  paddingBottom: 'var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px))',
});
