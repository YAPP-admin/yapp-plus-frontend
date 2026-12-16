/** 입력 영역의 가로 사진 목록과 본문 높이를 정의합니다. */
import { vars } from '@seed-design/css/vars';
import { style } from '@vanilla-extract/css';

export const row = style({
  overflowX: 'auto',
  padding: `${vars.$dimension.x1} ${vars.$dimension.x1} ${vars.$dimension.x1} 0`,
});
// SEED의 textarea 크기별 기본 높이보다 모임 본문의 최소 높이를 우선합니다.
export const textarea = style({ selectors: { '&&': { minHeight: 200 } } });

// SEED의 삭제 버튼 크기와 포커스 표시는 유지하고 시안의 색상과 바깥 테두리를 적용합니다.
export const removeButton = style({
  selectors: {
    '&&': {
      backgroundColor: vars.$color.bg.neutralSolid,
      color: vars.$color.palette.staticWhite,
      boxShadow: `0 0 0 2px ${vars.$color.bg.layerDefault}`,
    },
    '&&:hover': { backgroundColor: vars.$color.bg.neutralSolid },
    '&&:active': { backgroundColor: vars.$color.bg.neutralSolid },
  },
});
