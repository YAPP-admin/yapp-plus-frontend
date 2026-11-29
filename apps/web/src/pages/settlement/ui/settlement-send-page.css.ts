/** 송금 요약·정산 카드와 증빙 확대의 배치를 정의합니다. */
import { vars } from '@seed-design/css/vars';
import { style } from '@vanilla-extract/css';

export const page = style({
  maxWidth: 480,
  width: '100%',
  marginInline: 'auto',
  minHeight: '100%',
  background: vars.$color.bg.layerDefault,
});
export const body = style({
  display: 'flex',
  flexDirection: 'column',
  gap: 8,
  background: vars.$color.bg.layerBasement,
});
export const section = style({
  display: 'flex',
  flexDirection: 'column',
  gap: 12,
  padding: '18px 20px 20px',
  background: vars.$color.bg.layerDefault,
});
export const row = style({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 12,
});
export const title = style({ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6 });
export const text = style({ flex: 1, minWidth: 0, overflowWrap: 'anywhere' });
export const account = style([
  row,
  { padding: '12px 12px 12px 16px', borderRadius: 12, background: vars.$color.bg.neutralWeak },
]);
export const callout = style([
  row,
  {
    padding: 14,
    borderRadius: 10,
    background: vars.$color.bg.neutralWeak,
    justifyContent: 'flex-start',
  },
]);
export const thumbnail = style({
  position: 'relative',
  width: 48,
  height: 48,
  flexShrink: 0,
  padding: 0,
  border: `1px solid ${vars.$color.stroke.neutralMuted}`,
  borderRadius: 8,
  overflow: 'hidden',
  background: vars.$color.bg.neutralWeak,
});
export const image = style({ width: '100%', height: '100%', objectFit: 'cover' });
export const count = style({
  position: 'absolute',
  bottom: 3,
  right: 3,
  borderRadius: 999,
  padding: '1px 5px',
  background: vars.$color.bg.overlay,
  color: vars.$color.fg.onNeutralSolid,
  fontSize: 12,
});
export const gallery = style({
  maxHeight: '60vh',
  overflowY: 'auto',
  display: 'flex',
  flexDirection: 'column',
  gap: 12,
});
export const proof = style({ width: '100%', height: 'auto', objectFit: 'contain' });
export const dialog = style({ zIndex: 250 });
