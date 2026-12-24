/** 소모임 만들기 모달의 스타일입니다. 본문만 스크롤하고 저장·취소 버튼은 항상 보입니다. */
import { style } from '@vanilla-extract/css';
import { vars } from '@seed-design/css/vars';

export const dialog = style({
  width: 'min(40rem, calc(100vw - 2rem))',
  maxWidth: 'none',
  maxHeight: 'calc(100dvh - 2rem)',
  color: vars.$color.fg.neutral,
});

export const form = style({ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 });

export const body = style({
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 1fr)',
  flex: 1,
  gap: vars.$dimension.x5,
  minHeight: 0,
  overflowY: 'auto',
});

export const columns = style({
  display: 'grid',
  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  alignItems: 'start',
  gap: vars.$dimension.x4,
  '@media': { 'screen and (max-width: 42rem)': { gridTemplateColumns: 'minmax(0, 1fr)' } },
});

export const help = style({
  margin: 0,
  color: vars.$color.fg.neutralMuted,
  fontSize: vars.$fontSize.t2,
  fontWeight: vars.$fontWeight.regular,
  lineHeight: vars.$lineHeight.t2,
});

export const description = style({ minHeight: '5rem' });

export const label = style({
  margin: `0 0 ${vars.$dimension.x2}`,
  fontSize: vars.$fontSize.t4,
  fontWeight: vars.$fontWeight.medium,
  lineHeight: vars.$lineHeight.t4,
});

export const footer = style({
  flexDirection: 'row',
  flexWrap: 'wrap',
  alignItems: 'center',
  justifyContent: 'flex-end',
  gap: vars.$dimension.x2,
});
