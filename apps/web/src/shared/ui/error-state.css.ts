/** 영역형의 기존 여백과 페이지형의 본문 중앙 배치를 분리한다. */
import { vars } from '@seed-design/css/vars';
import { style } from '@vanilla-extract/css';

export const root = style({
  width: '100%',
  minWidth: 0,
  overflowWrap: 'anywhere',
  padding: `${vars.$dimension.x6} ${vars.$dimension.x4}`,
  flexGrow: 0,
});

export const pageRoot = style({
  width: '100%',
  maxWidth: '480px',
  minWidth: 0,
  flex: '1 0 auto',
  boxSizing: 'border-box',
  marginInline: 'auto',
  paddingInline: vars.$dimension.x5,

  // Figma의 본문 하단 52px을 제외한 공간에서 중앙 정렬한다. safe-area는 셸이 소유한다.
  paddingBlockEnd: vars.$dimension.x13,
  overflowWrap: 'anywhere',
});

export const content = style({
  width: '100%',
  minWidth: 0,
  flexShrink: 0,

  // 높이가 부족하면 자동 여백이 0이 되어 상단 콘텐츠가 스크롤 밖으로 잘리지 않는다.
  marginBlock: 'auto',
});

export const actions = style({
  paddingBlockStart: vars.$dimension.x4_5,
});

/** 시각적인 40px 버튼을 유지하면서 터치 영역은 최소 44px로 확보한다. */
export const actionTarget = style({
  '::after': {
    content: '""',
    position: 'absolute',
    insetInline: 0,
    top: '50%',
    minHeight: `calc(${vars.$dimension.x10} + ${vars.$dimension.x1})`,
    height: '100%',
    transform: 'translateY(-50%)',
  },
});
