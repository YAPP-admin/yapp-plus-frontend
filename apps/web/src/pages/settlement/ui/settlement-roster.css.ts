/** 명단의 검색·선택 영역만 배치합니다. safe-area는 상위 PageShell이 처리합니다. */
import { vars } from '@seed-design/css/vars';
import { style } from '@vanilla-extract/css';

export const page = style({
  // 선택 목록의 가로 스크롤이 상위 Grid의 페이지 폭을 늘리지 않게 합니다.
  minWidth: 0,
  minHeight: '100%',
  display: 'flex',
  flexDirection: 'column',
  background: vars.$color.bg.layerDefault,
});
export const header = style({
  display: 'grid',
  gridTemplateColumns: '44px 1fr 44px',
  alignItems: 'center',
  minHeight: 54,
  padding: `0 ${vars.$dimension.x4}`,
  textAlign: 'center',
});

/** 헤더 칸 안에서 터치 영역을 44px로 확보합니다. */
export const stepBackButton = style({ minWidth: 44, minHeight: 44 });
export const body = style({
  display: 'flex',
  flexDirection: 'column',
  gap: vars.$dimension.x3,
  padding: `${vars.$dimension.x3_5} ${vars.$dimension.x4} ${vars.$dimension.x6}`,
});
export const filters = style({ display: 'flex', gap: vars.$dimension.x2 });
export const generationSelect = style({
  // Select.Trigger의 크기 스타일보다 Chip의 medium 크기를 우선합니다.
  selectors: {
    '&&': {
      width: 'fit-content',
      height: 36,
      gap: 0,
      paddingInline: vars.$dimension.x2,
      borderRadius: vars.$radius.full,
      boxShadow: `inset 0 0 0 1px ${vars.$color.stroke.neutralMuted}`,
    },

    // 시각적 높이는 유지하면서 위아래 터치 영역을 각각 6px 확장합니다.
    '&::before': { content: '""', position: 'absolute', inset: '-6px 0' },
  },
});
export const generationMenu = style({
  width: 240,
  maxWidth: 'calc(100vw - 32px)',
  borderRadius: vars.$radius.r5,
  boxShadow: vars.$shadow.s3,
  background: vars.$color.bg.layerFloating,
});
export const filter = style({
  minHeight: 44,
  borderRadius: vars.$radius.full,
  border: `1px solid ${vars.$color.stroke.neutralMuted}`,
});
export const rows = style({
  display: 'flex',
  flexDirection: 'column',
  gap: vars.$dimension.x3,
  paddingTop: vars.$dimension.x3,
});
export const row = style({ width: '100%', minHeight: 44, gap: vars.$dimension.x3 });
export const avatar = style({ flexShrink: 0, borderRadius: vars.$radius.full });
export const member = style({
  flex: 1,
  minWidth: 0,
  display: 'flex',
  flexDirection: 'column',
  gap: vars.$dimension.x0_5,
});
export const footer = style({
  marginTop: 'auto',
  position: 'sticky',
  bottom: 0,
  background: vars.$color.bg.layerDefault,
  borderTop: `1px solid ${vars.$color.stroke.neutralMuted}`,
  padding: `${vars.$dimension.x3} ${vars.$dimension.x5}`,
  display: 'grid',
  gap: vars.$dimension.x2,
});

export const selectedMembers = style({
  gap: vars.$dimension.x3,
  overflowX: 'auto',
  padding: `${vars.$dimension.x2} 0`,
});
export const selectedMember = style({ flexShrink: 0, minWidth: 52 });
export const selectedRemove = style({
  position: 'relative',
  border: 0,
  background: 'transparent',
  padding: 0,
  minWidth: 44,
  minHeight: 44,
  cursor: 'pointer',
});
export const removeMark = style({
  position: 'absolute',
  right: 0,
  top: 0,
  width: 16,
  height: 16,
  borderRadius: vars.$radius.full,
  background: vars.$color.bg.neutralSolid,
  color: vars.$color.fg.onNeutralSolid,
  lineHeight: '16px',
  textAlign: 'center',
});
