/** 단일 참석 응답·수정 화면과 서버 참석자 명단에 사용하는 스타일입니다. */
import { vars } from '@seed-design/css/vars';
import { style } from '@vanilla-extract/css';

export const surveySection = style({
  borderTop: `8px solid ${vars.$color.bg.layerBasement}`,
  padding: '20px 20px 28px',
});

export const editButton = style({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  minHeight: '44px',
  minWidth: '44px',
  justifySelf: 'end',
  textDecoration: 'none',
  border: 0,
  background: 'transparent',
  color: vars.$color.fg.neutral,
  fontSize: vars.$fontSize.t5,
  fontWeight: vars.$fontWeight.medium,
  lineHeight: vars.$lineHeight.t5,
  selectors: {
    '&:focus-visible': {
      outline: `2px solid ${vars.$color.stroke.focusRing}`,
      outlineOffset: '2px',
    },
  },
});

export const noticeBox = style({
  marginTop: vars.$dimension.x3,
  padding: `${vars.$dimension.x3} ${vars.$dimension.x3_5}`,
  borderRadius: vars.$radius.r3,
  background: vars.$color.bg.neutralWeak,
  color: vars.$color.fg.neutral,
});

export const answerSummaryItem = style({
  display: 'flex',
  height: '52px',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: `0 ${vars.$dimension.x4}`,
  border: `1px solid ${vars.$color.stroke.neutralWeak}`,
  borderRadius: vars.$radius.r3,
});

export const attendeeSection = style({
  borderTop: `8px solid ${vars.$color.bg.layerBasement}`,
  padding: '20px',
});

export const meBadge = style({
  padding: '2px 6px',
  borderRadius: vars.$radius.r1,
  background: vars.$color.bg.neutralWeak,
  color: vars.$color.fg.neutralMuted,
});

export const closedSurveySection = style({
  paddingTop: vars.$dimension.x4_5,
  paddingBottom: vars.$dimension.x5,
});
export const closedNoticeBox = style([
  noticeBox,
  {
    marginTop: vars.$dimension.x4,
    padding: vars.$dimension.x3_5,
    borderRadius: vars.$radius.r2_5,
    whiteSpace: 'pre-line',
  },
]);
