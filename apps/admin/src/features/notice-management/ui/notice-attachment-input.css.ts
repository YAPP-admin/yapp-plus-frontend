/** SEED 미리보기 아래의 파일명 배치와 오류 목록만 보완한다. */
import { style } from '@vanilla-extract/css';
import { vars } from '@seed-design/css/vars';

export const item = style({ width: 80, flexShrink: 0 });
export const name = style({ margin: 0, overflowWrap: 'anywhere' });
export const errors = style({ margin: 0, paddingInlineStart: vars.$dimension.x5 });
