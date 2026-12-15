/** 검수 컨트롤과 분리된 커뮤니티 영역이 짧은 목록에서도 화면 높이를 채우도록 합니다. */
import { vars } from '@seed-design/css/vars';
import { style } from '@vanilla-extract/css';

const BOTTOM_INSET = 'var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px))';

export const preview = style({
  minHeight: `calc(100dvh - var(--seed-safe-area-top, 0px) - ${BOTTOM_INSET})`,
});

export const tabs = style({
  selectors: { '&&': { display: 'flex', flexDirection: 'column', flexGrow: 1 } },
});

export const header = style({
  position: 'sticky',
  top: 0,
  zIndex: 1,
  background: vars.$color.bg.layerDefault,
});

export const diningTab = style({
  selectors: { '&&:disabled': { color: vars.$color.fg.neutralSubtle } },
});

export const panel = style({
  selectors: {
    '&&': {
      display: 'flex',
      flexDirection: 'column',
      flex: '1 0 auto',
      overflow: 'visible',
    },
  },
});

export const feedback = style({
  position: 'sticky',
  bottom: BOTTOM_INSET,
  background: vars.$color.bg.layerDefault,
  color: vars.$color.fg.neutral,
  fontSize: vars.$fontSize.t4,
  selectors: { '&:not(:empty)': { paddingBlock: vars.$dimension.x2 } },
});
