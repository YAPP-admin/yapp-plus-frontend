/** 회원 웹의 스낵바 영역을 본문 너비와 하단 메뉴에 맞춥니다. */
import { vars } from '@seed-design/css/vars';
import type { CSSProperties } from 'react';

/** 하단 메뉴와 안전 영역을 고려하는 회원 웹 공통 스낵바 배치입니다. */
export const SNACKBAR_REGION_STYLE = {
  bottom: 'calc(var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)) + 70px)',
  '--snackbar-region-offset': '70px',
  width: '100%',
  maxWidth: '480px',
  boxSizing: 'border-box',
  marginInline: 'auto',
  paddingInline: vars.$dimension.x4,
} as CSSProperties;
