/** 소모임 상세의 커버와 탭, 참여자 목록에만 적용하는 스타일입니다. */
import { vars } from '@seed-design/css/vars';
import { style } from '@vanilla-extract/css';
import body from './recruitment-body.svg';
import head from './recruitment-head.png';

export const page = style({
  wordBreak: 'keep-all',
  overflowWrap: 'anywhere',
  background: vars.$color.bg.layerDefault,
  color: vars.$color.fg.neutral,
});

export const tabsRoot = style({ display: 'flex', flexDirection: 'column', flex: '1 0 auto' });
export const panel = style([tabsRoot, { selectors: { '&[hidden]': { display: 'none' } } }]);

export const header = style({
  flexShrink: 0,
  textAlign: 'center',
  minHeight: '56px',
  paddingInline: vars.$dimension.x4,
  background: vars.$color.bg.layerDefault,
});

export const cover = style({
  selectors: { 'img&': { display: 'block' } },
  width: '100%',
  height: '180px',
  flexShrink: 0,
  objectFit: 'cover',
});

export const tabs = style({
  position: 'sticky',
  top: 0,
  zIndex: 1,
  paddingInline: vars.$dimension.x4,
});

export const indicator = style({
  left: `calc(var(--indicator-left) + ${vars.$dimension.x4})`,
  width: 'var(--indicator-width)',
  '@media': { '(prefers-reduced-motion: reduce)': { transition: 'none' } },
});

// WebKit에서 목록 의미를 유지하면서 표식만 숨깁니다.
export const list = style({ margin: 0, padding: 0, listStyleType: "''" });
export const participant = style({ selectors: { '& + &': { marginTop: vars.$dimension.x3 } } });

export const avatar = style({
  flexShrink: 0,
  width: '40px',
  height: '40px',
});

export const divider = style({
  width: '1px',
  height: vars.$dimension.x2_5,
  background: vars.$color.stroke.neutralWeak,
});

export const vacancy = style({
  width: '40px',
  height: '40px',
  border: `1px dashed ${vars.$color.stroke.neutralWeak}`,
  borderRadius: vars.$radius.full,
  overflow: 'hidden',
  position: 'relative',
  '::before': {
    content: '""',
    position: 'absolute',
    inset: 0,
    background: vars.$color.fg.neutral,
    mask: `url("${head}") center 9px / 15px 15px no-repeat, url("${body}") center 23px no-repeat`,
  },
});

export const infoIcon = style({
  flexShrink: 0,
  '@media': { '(prefers-color-scheme: dark)': { filter: 'invert(1)' } },
});
