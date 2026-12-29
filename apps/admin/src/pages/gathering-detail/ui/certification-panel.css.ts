/** 주차 인증 글 패널의 사진·본문·댓글 스타일입니다. 색과 글자 크기는 상세 화면의 표와 맞춥니다. */
import { globalStyle, style } from '@vanilla-extract/css';
import { vars } from '@seed-design/css/vars';

const REDUCED_MOTION = {
  '(prefers-reduced-motion: reduce)': { animation: 'none' },
} as const;

/**
 * SEED의 backdrop은 positioner에만 선언된 변수를 참조해 z-index가 auto가 됩니다. 주소로 바로 열 때
 * 고정된 사이드바나 표가 배경 위로 올라오지 않도록 positioner와 같은 값을 지정합니다.
 */
export const backdrop = style({
  '@media': REDUCED_MOTION,
  selectors: { '&&': { zIndex: 2 } },
});

/** SEED의 content는 touch-action을 막으므로 본문을 세로로 스크롤할 수 있게 되돌립니다. */
export const content = style({
  '@media': REDUCED_MOTION,
  selectors: { '&&': { touchAction: 'pan-y' } },
});

export const title = style({
  selectors: { '&&': { fontSize: vars.$fontSize.t6, lineHeight: vars.$lineHeight.t6 } },
});

export const description = style({
  selectors: { '&&': { fontSize: vars.$fontSize.t2, lineHeight: vars.$lineHeight.t2 } },
});

export const message = style({
  margin: 0,
  paddingBlock: vars.$dimension.x12,
  color: vars.$color.fg.neutralMuted,
  textAlign: 'center',
});

export const photos = style({
  display: 'grid',
  gap: vars.$dimension.x3,
  margin: 0,
  padding: 0,
  listStyle: 'none',
});

/** 사진을 받기 전에도 자리를 잡아 두고, 세로 사진도 잘리지 않게 전체를 보여줍니다. */
export const photo = style({
  display: 'block',
  width: '100%',
  aspectRatio: '4 / 3',
  borderRadius: vars.$radius.r3,
  background: vars.$color.bg.neutralWeak,
  objectFit: 'contain',
});

export const photoError = style({
  display: 'grid',
  placeContent: 'center',
  justifyItems: 'center',
  gap: vars.$dimension.x2,
  aspectRatio: '4 / 3',
  borderRadius: vars.$radius.r3,
  background: vars.$color.bg.neutralWeak,
  color: vars.$color.fg.neutralMuted,
  fontSize: vars.$fontSize.t2,
});

export const body = style({
  margin: 0,
  fontSize: vars.$fontSize.t4,
  lineHeight: vars.$lineHeight.t4,
  overflowWrap: 'anywhere',
  whiteSpace: 'pre-wrap',
});

export const comments = style({
  border: `1px solid ${vars.$color.stroke.neutralMuted}`,
  borderRadius: vars.$radius.r3,
});

export const commentTable = style({
  width: '100%',
  borderCollapse: 'collapse',
  fontSize: vars.$fontSize.t2,
  lineHeight: vars.$lineHeight.t2,
  textAlign: 'left',
});

globalStyle(`${commentTable} th, ${commentTable} td`, {
  padding: vars.$dimension.x3,
  borderBottom: `1px solid ${vars.$color.stroke.neutralMuted}`,
  color: vars.$color.fg.neutralMuted,
  fontWeight: vars.$fontWeight.regular,
  verticalAlign: 'top',
});
globalStyle(`${commentTable} tbody tr:last-child > *`, { borderBottom: 0 });
globalStyle(`${commentTable} th:last-child, ${commentTable} td:last-child`, {
  width: '7rem',
});

export const commentBody = style({
  overflowWrap: 'anywhere',
  whiteSpace: 'pre-wrap',
  selectors: { [`${commentTable} &&`]: { color: vars.$color.fg.neutral } },
});
