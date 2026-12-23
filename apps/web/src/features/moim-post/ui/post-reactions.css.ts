/** 게시물 반응과 댓글의 표시 간격·터치 영역을 정의합니다. */
import { vars } from '@seed-design/css/vars';
import { style } from '@vanilla-extract/css';
import { likes } from './moim-post.css';
import heartFill from './heart-fill.svg';

const { $color: color, $dimension: space } = vars;

export const like = style({
  position: 'relative',
  display: 'flex',

  // 인접한 댓글 수를 덮지 않고 터치 영역만 확장합니다.
  '::after': { content: '""', position: 'absolute', inset: '-12px -8px' },
  ':disabled': { cursor: 'default' },
  ':focus-visible': { outline: `2px solid ${color.fg.brand}`, outlineOffset: 3 },
  selectors: {
    '&&': { color: 'inherit', padding: 0, minWidth: 0, minHeight: 0, background: 'transparent' },
    '&&:hover:not(:disabled)': { background: 'transparent', color: color.fg.brand },
    '&&:active': { background: 'transparent' },
    '&&[aria-pressed="true"]': { color: color.fg.brand },
  },
});
export const liked = style({ color: color.fg.brand });
export const selected = style([
  likes,
  {
    selectors: { '&&::before': { maskImage: `url("${heartFill}")` } },
  },
]);

export const section = style({
  borderTop: `${space.x2} solid ${color.bg.neutralWeak}`,
  overflowWrap: 'anywhere',
  color: color.fg.neutral,
});
export const inset = style({ paddingInline: space.x4 });

// 등록한 댓글이 하단 입력창과 완료 스낵바에 가려지지 않도록 스크롤 여유를 둡니다.
export const comment = style({
  scrollMarginBottom: 'calc(8rem + var(--safe-area-inset-bottom, 0px))',
});
export const list = style({
  listStyle: 'none',
  padding: 0,
  marginBlock: `calc(-1 * ${space.x2})`,
});
export const avatar = style({
  flexShrink: 0,
  selectors: { '&&': { width: space.x8, height: space.x8 } },
});
export const body = style({ whiteSpace: 'pre-wrap' });
export const commentAction = style({
  border: 0,
  background: 'transparent',
  color: color.fg.neutralSubtle,
  fontSize: vars.$fontSize.t2,
  lineHeight: vars.$lineHeight.t2,
  padding: `${space.x1} ${space.x1}`,
  cursor: 'pointer',
  ':disabled': { opacity: 0.5, cursor: 'default' },
  ':focus-visible': { outline: `2px solid ${color.fg.brand}` },
});
export const dialogPositioner = style({ zIndex: 101 });
export const dialogContent = style({ width: '272px', maxWidth: 'calc(100vw - 32px)' });
export const editHeader = style({
  display: 'flex',
  justifyContent: 'space-between',
  padding: `${space.x2} ${space.x4} 0`,
  background: color.bg.layerDefault,
  color: color.fg.neutralSubtle,
  fontSize: vars.$fontSize.t2,
  lineHeight: vars.$lineHeight.t2,
});
export const editCancel = style({
  border: 0,
  background: 'transparent',
  color: color.fg.neutral,
  cursor: 'pointer',
});

export const form = style({
  display: 'flex',
  alignItems: 'end',
  gap: space.x2,
  padding: `${space.x2} ${space.x4}`,
  background: color.bg.layerDefault,
  borderTop: `1px solid ${color.stroke.neutralSubtle}`,
});
export const field = style({
  selectors: {
    '&&': {
      minHeight: space.x12,
      borderRadius: vars.$radius.r6,
      backgroundColor: color.bg.neutralWeak,
      boxShadow: 'none',
    },
    '&&[data-multiline]': { borderRadius: vars.$radius.r4 },
  },
});
const typography = { fontSize: vars.$fontSize.t5, lineHeight: vars.$lineHeight.t5 };
export const input = style({
  selectors: {
    '&&&': {
      ...typography,
      minHeight: space.x12,
      maxHeight: '120px',
      paddingBlock: space.x3,
      overflowY: 'auto',
    },
    '&&&::placeholder': typography,
  },
});
export const send = style({
  selectors: {
    '&&': { height: space.x12, padding: 0, borderRadius: vars.$radius.full, flexShrink: 0 },
    '&&:disabled': {
      '@media': {
        '(prefers-color-scheme: dark)': { filter: 'grayscale(1) invert(1) brightness(3)' },
      },
    },
  },
});
