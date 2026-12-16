/** 짧은 목록에서도 삭제 완료 안내와 인증 버튼을 같은 검수 화면 안에 배치합니다. */
import { style } from '@vanilla-extract/css';

export const panel = style({
  display: 'flex',
  flexDirection: 'column',
  minHeight: '100dvh',
  boxSizing: 'border-box',
  paddingBottom: 'var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px))',
});
