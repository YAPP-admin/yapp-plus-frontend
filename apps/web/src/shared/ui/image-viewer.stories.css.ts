/** 공통 뷰어와 같은 썸네일 자르기·선택 상태로 전환을 확인합니다. */
import { style } from '@vanilla-extract/css';

export const gallery = style({ display: 'flex', gap: 12, padding: 24 });
export const thumbnail = style({
  width: 120,
  selectors: { '&[data-viewer-selected]': { visibility: 'hidden' } },
});
export const trigger = style({
  // 브라우저의 터치 하이라이트가 이미지 전환 위에 덧씌워지지 않게 합니다.
  WebkitTapHighlightColor: 'transparent',
  selectors: { '&&': { padding: 0, height: 'auto', width: '100%' } },
});
export const frame = style({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '100%',
  aspectRatio: '4 / 5',
  overflow: 'hidden',
});
export const content = style({ display: 'block', flexShrink: 0 });
export const image = style({
  display: 'block',
  width: '100%',
  height: 'auto',
});
