/** 홈의 주간 일정·출석 상태와 바로가기·개발용 미리보기 스타일을 정의한다. */
import { vars } from '@seed-design/css/vars';
import { keyframes, style, styleVariants } from '@vanilla-extract/css';

export const srOnly = style({
  position: 'absolute',
  width: '1px',
  height: '1px',
  padding: 0,
  margin: '-1px',
  overflow: 'hidden',
  clip: 'rect(0, 0, 0, 0)',
  whiteSpace: 'nowrap',
  borderWidth: 0,
});

export const container = style({
  width: '100%',
  maxWidth: '480px',
  margin: '0 auto',
  boxSizing: 'border-box',
  background: vars.$color.bg.layerBasement,
  minHeight: '100%',
});

/** 공지 빈 상태를 홈 본문의 남은 공간에 배치하며 작은 화면에서는 내용 높이를 보존한다. */
export const noticesSection = style({ flexGrow: 1 });

export const noticeEmpty = style({
  flexGrow: 1,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: vars.$dimension.x3_5,
  paddingBlock: vars.$dimension.x6,
});

export const content = style({
  flexGrow: 1,
  padding: `14px ${vars.$dimension.x4} ${vars.$dimension.spacingY.screenBottom}`,
  boxSizing: 'border-box',
  selectors: {
    // 빈 상태는 하단 메뉴 위의 남은 공간을 사용하므로 목록용 하단 여백을 더하지 않는다.
    [`&:has(${noticeEmpty})`]: { paddingBottom: 0 },
  },
});

export const noticeEmptyGraphic = style({
  width: 66,
  height: 54,
  flexShrink: 0,
  opacity: 0.5,
});

export const noticeEmptyText = style({
  margin: 0,
  fontSize: vars.$fontSize.t4,
  lineHeight: vars.$lineHeight.t4,
  fontWeight: vars.$fontWeight.regular,
  color: vars.$color.fg.neutralSubtle,
  textAlign: 'center',
});

export const sessionCard = style({
  // 진입 중인 배너의 음수 여백을 카드 아래에 유지한다.
  position: 'relative',
  display: 'flex',
  flexDirection: 'column',
  gap: vars.$dimension.x4,
  padding: '18px 20px',
  background: vars.$color.bg.layerDefault,
  borderRadius: vars.$radius.r3,
  boxSizing: 'border-box',
});

export const sessionHeader = style({
  display: 'flex',
  flexDirection: 'column',
  gap: vars.$dimension.x1,
});

export const sessionHeaderTop = style({
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  width: '100%',
});

export const sessionToggleChip = style({
  display: 'inline-flex',
  alignItems: 'center',
  padding: '4px 8px',
  borderRadius: '6px',
  backgroundColor: vars.$color.bg.neutralMuted,
  color: vars.$color.fg.neutralMuted,
  fontSize: '11px',
  fontWeight: vars.$fontWeight.bold,
  border: 'none',
  cursor: 'pointer',
  transition: 'background-color 0.15s ease',
  selectors: {
    '&:hover': {
      backgroundColor: vars.$color.bg.neutralWeakPressed,
    },
  },
});

export const locationRow = style({
  display: 'flex',
  alignItems: 'center',
  gap: vars.$dimension.x1,
});

export const locationPin = style({
  flexShrink: 0,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  color: vars.$color.fg.neutralMuted,
});

export const locationText = style({
  fontSize: vars.$fontSize.t3,
  lineHeight: vars.$lineHeight.t3,
  fontWeight: vars.$fontWeight.medium,
  color: vars.$color.fg.neutralMuted,
});

export const sessionTitle = style({
  fontSize: '20px',
  lineHeight: '27px',
  fontWeight: vars.$fontWeight.bold,
  color: vars.$color.fg.neutral,
  margin: 0,
});

export const calendarWeek = style({
  display: 'flex',
  justifyContent: 'center',
  alignItems: 'center',
  padding: '0 10px',
  boxSizing: 'border-box',
  width: '100%',
});

export const calendarDayItem = style({
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: vars.$dimension.x1,
  flex: 1,
  paddingBottom: vars.$dimension.x4,
  boxSizing: 'border-box',
  borderRight: `1px dashed ${vars.$color.stroke.neutralSubtle}`,
  selectors: {
    '&:last-child': {
      borderRight: 'none',
    },
  },
});

export const calendarDayLabel = style({
  fontSize: vars.$fontSize.t1,
  lineHeight: vars.$lineHeight.t1,
  fontWeight: vars.$fontWeight.regular,
  color: vars.$color.fg.neutralMuted,
});

export const calendarDateBadge = style({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '20px',
  height: '20px',
  borderRadius: vars.$radius.full,
  fontSize: vars.$fontSize.t2,
  lineHeight: vars.$lineHeight.t2,
  fontWeight: vars.$fontWeight.medium,
  color: vars.$color.fg.neutralSubtle,
});

export const calendarDateBadgeActive = style([
  calendarDateBadge,
  {
    background: vars.$color.bg.neutralSolid,
    color: vars.$color.fg.onNeutralSolid,
  },
]);

/** 운영 달력의 점선·높이는 Android 기준이며 완료 상태에서 문구 공간을 확보한다. */
export const calendarDayItemWithStatus = style([
  calendarDayItem,
  {
    gap: vars.$dimension.x1,
    paddingBottom: 0,
    minHeight: '54px',
    selectors: {
      '&:first-child': { borderLeft: `1px dashed ${vars.$color.stroke.neutralSubtle}` },
      '&:last-child': { borderRight: `1px dashed ${vars.$color.stroke.neutralSubtle}` },
      [`${calendarWeek}[data-result] &`]: { gap: vars.$dimension.x0_5, minHeight: '58px' },
    },
  },
]);

/** 지각·결석은 20px 원 바로 아래에 표식을 붙이고 출석 배지는 24px 공간을 유지한다. */
export const calendarDateSlot = style({
  width: '24px',
  height: '24px',
  selectors: {
    [`${calendarWeek}[data-result="late"] &, ${calendarWeek}[data-result="absent"] &`]: {
      height: '20px',
    },
  },
});

/** 날짜 텍스트 뒤에 Figma 원본 배경을 배치하는 완료 표시다. */
export const calendarDateBadgeCompleted = style([
  calendarDateBadge,
  {
    position: 'relative',
    isolation: 'isolate',
    width: '24px',
    height: '24px',

    // 배경 SVG는 테마와 무관한 브랜드색이므로 숫자도 흰색을 유지한다.
    color: vars.$color.fg.onBrandSolid,
  },
]);

/** 원본 SVG의 고유 크기를 유지하고 날짜 숫자 뒤에 중앙 정렬한다. */
export const calendarDateBadgeImage = style({
  position: 'absolute',
  zIndex: -1,
  top: '50%',
  left: '50%',
  transform: 'translate(-50%, -50%)',
});

/** 완료 여부와 무관하게 한 줄의 상태 문구 높이를 확보한다. */
export const calendarAttendanceSlot = style({
  width: '100%',
  minHeight: vars.$lineHeight.t1,
  fontSize: vars.$fontSize.t1,
  lineHeight: vars.$lineHeight.t1,
  fontWeight: vars.$fontWeight.regular,
  textAlign: 'center',
});

/** 출석 완료 문구를 날짜 열 너비의 브랜드 배경 위에 표시한다. */
export const calendarAttendanceLabel = style({
  display: 'block',
  background: vars.$color.bg.brandWeak,
  color: vars.$color.fg.brand,
});

export const attendanceButton = style({
  width: '100%',
  height: '44px',
});

export const teamPhotoActionLoading = style({
  width: '100%',
  minHeight: '57px',
});

export const teamPhotoStatus = style({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: vars.$dimension.x2,
  minHeight: '57px',
  padding: '8px 10px',
  borderRadius: '10px',
  background: vars.$color.bg.layerDefaultPressed,
  boxSizing: 'border-box',
});

export const teamPhotoText = style({
  display: 'flex',
  minWidth: 0,
  alignItems: 'center',
  gap: '10px',
});

export const teamPhotoThumbnail = style({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  selectors: { '&[data-viewer-selected]': { visibility: 'hidden' } },
  width: '41px',
  height: '41px',
  flex: '0 0 auto',
  placeItems: 'center',
  overflow: 'hidden',
  borderRadius: '6px',
  background: vars.$color.bg.neutralWeak,
  color: vars.$color.fg.neutralMuted,
});

export const teamPhotoThumbnailImage = styleVariants({
  portrait: { display: 'block', width: '100%', height: 'auto' },
  landscape: { display: 'block', width: 'auto', height: '100%' },
});

export const teamPhotoTrigger = style({
  WebkitTapHighlightColor: 'transparent',
  selectors: { '&&': { padding: 0, width: '41px', height: '41px', minWidth: '41px' } },
});
const teamPhotoContentBase = style({ display: 'block', flexShrink: 0 });
export const teamPhotoContent = styleVariants({
  portrait: [teamPhotoContentBase, { width: '100%' }],
  landscape: [teamPhotoContentBase, { height: '100%', width: 'max-content' }],
});

export const teamPhotoTitle = style({
  margin: 0,
  overflow: 'hidden',
  color: vars.$color.fg.neutral,
  fontSize: vars.$fontSize.t4,
  fontWeight: vars.$fontWeight.bold,
  lineHeight: vars.$lineHeight.t4,
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});

export const teamPhotoMeta = style({
  margin: '2px 0 0',
  overflow: 'hidden',
  color: vars.$color.fg.neutralSubtle,
  fontSize: vars.$fontSize.t2,
  fontWeight: vars.$fontWeight.medium,
  lineHeight: vars.$lineHeight.t2,
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});

export const teamPhotoIcon = style({
  flex: '0 0 auto',
  color: vars.$color.fg.neutralMuted,
});

export const quickCardsGrid = style({
  width: '100%',
});

export const quickCardCol = style({
  flex: '1 1 0px',
  minWidth: 0,
  position: 'relative',
});

export const quickCard = style({
  width: '100%',
  height: '70px',
  position: 'relative',
  overflow: 'hidden',
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'center',
  alignItems: 'flex-start',
  textAlign: 'left',
  padding: '14px 20px',
  background: vars.$color.bg.layerDefault,
  borderRadius: vars.$radius.r3,
  textDecoration: 'none',
  boxSizing: 'border-box',
  border: 'none',
  outline: 'none',
  cursor: 'pointer',
  fontFamily: 'inherit',
  color: 'inherit',
  margin: 0,
  transition: 'background-color 150ms ease, transform 100ms ease',
  selectors: {
    '&:active': {
      background: vars.$color.bg.layerDefaultPressed,
      transform: 'scale(0.98)',
    },
    '&:focus-visible': {
      outline: `2px solid ${vars.$color.fg.neutral}`,
      outlineOffset: '2px',
    },
  },
});

// 버튼과 툴팁 닫기 스타일은 바깥 요소에 두고 카드의 배경과 이미지 잘림은 안쪽에서 처리합니다.
export const reportCardButton = style({
  selectors: {
    '&&': {
      display: 'block',
      width: '100%',
      height: 'auto',
      minWidth: 0,
      padding: 0,
      margin: 0,
      border: 'none',
      borderRadius: vars.$radius.r3,
      background: 'transparent',
    },
  },
});

export const quickCardContent = style({
  position: 'relative',
  zIndex: 1,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'flex-start',
  textAlign: 'left',
  gap: '2px',
});

export const quickCardTitle = style({
  fontSize: '16px',
  lineHeight: '22px',
  fontWeight: vars.$fontWeight.bold,
  color: vars.$color.fg.neutral,
  textAlign: 'left',
  margin: 0,
});

export const quickCardSubtitle = style({
  fontSize: '13px',
  lineHeight: '18px',
  fontWeight: vars.$fontWeight.medium,
  color: vars.$color.fg.neutralSubtle,
  textAlign: 'left',
  margin: 0,
});

export const quickCardGraphicSession = style({
  position: 'absolute',
  right: '-48px',
  bottom: '-32px',
  width: '150px',
  height: '106px',
  pointerEvents: 'none',
  userSelect: 'none',
});

export const quickCardGraphicAttendance = style({
  position: 'absolute',
  right: '-48px',
  bottom: '-35px',
  width: '150px',
  height: '106px',
  pointerEvents: 'none',
  userSelect: 'none',
});

export const noticesSectionTitle = style({
  fontSize: vars.$fontSize.t6,
  lineHeight: vars.$lineHeight.t6,
  fontWeight: vars.$fontWeight.bold,
  color: vars.$color.fg.neutral,
  margin: 0,
});

export const noticeCard = style({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: '14px 16px 14px 20px',
  background: vars.$color.bg.layerDefault,
  borderRadius: vars.$radius.r3,
  textDecoration: 'none',
  boxSizing: 'border-box',
  gap: vars.$dimension.x2,
  transition: 'background-color 150ms ease, transform 100ms ease',
  selectors: {
    '&:active': {
      background: vars.$color.bg.layerDefaultPressed,
      transform: 'scale(0.99)',
    },
    '&:focus-visible': {
      outline: `2px solid ${vars.$color.fg.neutral}`,
      outlineOffset: '2px',
    },
  },
});

/** 로딩 카드는 탐색 동작이나 눌림 피드백을 제공하지 않습니다. */
export const noticeLoadingCard = style([noticeCard, { pointerEvents: 'none' }]);

export const noticeContent = style({
  minWidth: 0,
});

export const chip = style({
  minHeight: 0,
  WebkitFontSmoothing: 'auto',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: '2px 6px',
  borderRadius: '4px',
  fontSize: vars.$fontSize.t2,
  lineHeight: vars.$lineHeight.t2,
  fontWeight: vars.$fontWeight.bold,
});

export const chipBlue = style([
  chip,
  {
    background: vars.$color.bg.informativeWeak,
    color: vars.$color.fg.informative,
  },
]);

export const chipGray = style([
  chip,
  {
    background: vars.$color.bg.neutralMuted,
    color: vars.$color.fg.neutralMuted,
  },
]);

export const noticeTitle = style({
  fontSize: vars.$fontSize.t4,
  lineHeight: vars.$lineHeight.t4,
  fontWeight: vars.$fontWeight.bold,
  color: vars.$color.fg.neutralMuted,
  margin: 0,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});

export const noticeChevron = style({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  color: vars.$color.fg.placeholder,
  flexShrink: 0,
});

export const attendedBadge = style({
  minHeight: 0,
  WebkitFontSmoothing: 'auto',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  marginTop: '4px',
  padding: '2px 4px',
  borderRadius: '4px',
  backgroundColor: vars.$color.bg.brandWeak,
  color: vars.$color.fg.brand,
  fontSize: '11px',
  fontWeight: 700,
  lineHeight: '13px',
});

export const disabledSessionButton = style({
  width: '100%',
  height: '44px',
  borderRadius: '8px',
  backgroundColor: `${vars.$color.bg.disabled} !important`,
  color: `${vars.$color.fg.disabled} !important`,
  fontSize: '14px !important',
  fontWeight: '700 !important',
  cursor: 'default',
});

export const attendedSessionButton = style({
  width: '100%',
  height: '44px',
  borderRadius: '8px',
  backgroundColor: `${vars.$color.bg.neutralSolid} !important`,
  opacity: 0.5,
  color: `${vars.$color.fg.onNeutralSolid} !important`,
  fontSize: '16px !important',
  lineHeight: '22px !important',
  fontWeight: '700 !important',
  cursor: 'default',
});

export const quickCardWrapper = style({
  position: 'relative',
  flex: 1,
  display: 'flex',
  flexDirection: 'column',
});

// 홈 안내는 본문 위에 표시하되 팀 세션 결과 시트와 배경보다 아래에 둡니다.
export const helpBubblePositioner = style({
  selectors: {
    '&&': {
      zIndex: 1,
    },
  },
});

export const helpBubbleContent = style({
  backgroundColor: `${vars.$color.bg.neutralSolid} !important`,
  padding: '8px 10px !important',
  borderRadius: '8px !important',
  boxShadow: vars.$shadow.s1,
});

export const helpBubbleTitle = style({
  fontSize: '12px !important',
  lineHeight: '16px !important',
  fontWeight: '500 !important',
  color: `${vars.$color.fg.onNeutralSolid} !important`,
  textAlign: 'center',
  whiteSpace: 'pre-line',
  margin: 0,
});

export const helpBubbleArrowTip = style({
  fill: `${vars.$color.bg.neutralSolid} !important`,
});

export const sheetContent = style({
  borderTopLeftRadius: '16px !important',
  borderTopRightRadius: '16px !important',
  backgroundColor: `${vars.$color.bg.layerFloating} !important`,
  padding: '0 !important',
  boxSizing: 'border-box',

  // 높이와 키보드 위치는 SEED 바텀시트가 조정한다. 외곽을 스크롤하면 배경 확장용 ::after까지
  // 스크롤되어 키보드가 열린 뒤 헤더와 입력 영역의 위치가 어긋난다.
});

export const sheetHandleArea = style({
  padding: '14px 10px 10px',
  boxSizing: 'border-box',
});

export const sheetHandleBar = style({
  width: '52px',
  height: '4px',
  borderRadius: '9999px',
  backgroundColor: vars.$color.bg.neutralWeak,
});

export const sheetContainer = style({
  padding: '0 18px 18px',
  boxSizing: 'border-box',
  width: '100%',
});

export const sheetTitle = style({
  fontSize: '20px',
  lineHeight: '27px',
  fontWeight: 700,
  color: vars.$color.fg.neutral,
  margin: 0,
  textAlign: 'left',
});

export const sheetDescription = style({
  fontSize: '14px',
  lineHeight: '19px',
  fontWeight: 500,
  color: vars.$color.fg.neutralMuted,
  margin: 0,
  textAlign: 'left',
});

export const reportTypeGroup = style({ border: 0, padding: 0, margin: 0 });
export const reportHandleArea = style({
  display: 'flex',
  justifyContent: 'center',
  padding: '14px 10px',
});
export const reportTypeOption = style({
  minHeight: vars.$dimension.x14,
  width: '100%',
  justifyContent: 'center',
});
export const reportReasonTextarea = style({ minHeight: '94px' });
export const reportReasonFooter = style({
  display: 'flex',
  justifyContent: 'flex-end',
  gap: vars.$dimension.x2,
  fontSize: vars.$fontSize.t4,
  lineHeight: vars.$lineHeight.t4,
  color: vars.$color.fg.neutralSubtle,
  paddingInline: vars.$dimension.x0_5,
});
export const reportCount = style({
  display: 'flex',
  gap: '4px',
  flexShrink: 0,
});
export const reportCountValue = style({ color: vars.$color.fg.neutral });
export const reportForm = style({
  display: 'flex',
  flexDirection: 'column',
  gap: vars.$dimension.x5,
});

/** 제출한 보고의 유형·시각과 원문 사유를 표시합니다. */
export const reportSummary = style({
  width: '100%',
  boxSizing: 'border-box',
  border: `1px solid ${vars.$color.stroke.neutralWeak}`,
  borderRadius: vars.$radius.r3,
  padding: `${vars.$dimension.x3} ${vars.$dimension.x4}`,
});
export const reportSummaryMeta = style({
  color: vars.$color.fg.neutralSubtle,
  fontSize: vars.$fontSize.t3,
});
export const reportSummaryTag = style({
  background: vars.$color.bg.warningWeak,
  color: vars.$color.fg.warning,
  padding: '2px 6px',
  borderRadius: 4,
  fontSize: vars.$fontSize.t1,
  fontWeight: vars.$fontWeight.bold,
});
export const reportSummaryAbsent = style([
  reportSummaryTag,
  { background: vars.$color.bg.criticalWeak, color: vars.$color.fg.critical },
]);
export const reportSummaryReason = style({
  margin: 0,
  whiteSpace: 'pre-wrap',
  overflowWrap: 'anywhere',
  color: vars.$color.fg.neutral,
  fontSize: vars.$fontSize.t4,
  lineHeight: vars.$lineHeight.t4,
});

export const codeInput = style({
  width: '54px',
  height: '54px',
  borderRadius: '12px',
  border: `1px solid ${vars.$color.stroke.neutralWeak}`,
  backgroundColor: vars.$color.bg.layerDefault,
  textAlign: 'center',
  fontSize: '18px',
  fontWeight: 700,
  lineHeight: '24px',
  color: vars.$color.fg.neutral,
  outline: 'none',
  boxSizing: 'border-box',
  padding: 0,
  transition: 'border-color 0.15s ease',
  '::placeholder': {
    color: vars.$color.fg.placeholder,
    fontSize: '18px',
    fontWeight: 700,
    opacity: 1,
  },
  selectors: {
    '&:focus': {
      borderColor: vars.$color.stroke.neutralSolid,
    },
    '&:focus-visible': {
      outline: `2px solid ${vars.$color.fg.neutral}`,
      outlineOffset: '2px',
    },
    '&:focus::placeholder': {
      color: 'transparent !important',
      opacity: '0 !important',
    },
  },
});

export const codeInputError = style([
  codeInput,
  {
    borderColor: `${vars.$color.stroke.criticalSolid} !important`,
    color: vars.$color.fg.critical,
    selectors: {
      '&:focus': {
        borderColor: `${vars.$color.stroke.criticalSolid} !important`,
      },
      '&:focus::placeholder': {
        color: 'transparent !important',
        opacity: '0 !important',
      },
    },
  },
]);

export const codeErrorMessage = style({
  fontSize: '13px',
  lineHeight: '18px',
  fontWeight: 500,
  color: vars.$color.fg.critical,
  margin: 0,
});

export const attendanceFeedbackMessage = style({
  fontSize: vars.$fontSize.t3,
  lineHeight: vars.$lineHeight.t3,
  fontWeight: vars.$fontWeight.medium,
  color: vars.$color.fg.critical,
  textAlign: 'center',
  overflowWrap: 'anywhere',
});

export const attendanceProgressMessage = style({
  minHeight: vars.$dimension.x5,
  fontSize: vars.$fontSize.t3,
  lineHeight: vars.$lineHeight.t3,
  fontWeight: vars.$fontWeight.medium,
  color: vars.$color.fg.neutralMuted,
  textAlign: 'center',
  margin: 0,
});

export const sessionButtonWrapper = style({
  position: 'relative',
  width: '100%',
});

export const teamSessionButton = style({
  width: '100%',
  height: '44px',
  borderRadius: '8px',

  // HelpBubbleCloseButton의 투명 배경만 덮고 SEED pressed 상태는 유지합니다.
  backgroundColor: vars.$color.bg.neutralSolid,
  color: `${vars.$color.fg.onNeutralSolid} !important`,
  fontSize: '14px !important',
  fontWeight: '700 !important',
  cursor: 'pointer',
});

export const sheetPrimaryButton = style({
  width: '100%',
  height: '52px',
  borderRadius: '12px !important',
  color: `${vars.$color.fg.onBrandSolid} !important`,
  fontSize: '16px !important',
  fontWeight: '700 !important',
});

export const teamRulesList = style({
  margin: 0,
  padding: 0,
  width: '100%',
  listStyle: 'none',
});

export const teamRuleItem = style({
  fontSize: '13px',
  lineHeight: '18px',
  fontWeight: 500,
  color: vars.$color.fg.neutralMuted,
});

export const teamCheckIcon = style({
  width: '16px',
  height: '16px',
  flexShrink: 0,
  color: vars.$color.fg.brand,
});

export const teamGraphicWrap = style({
  aspectRatio: '337 / 158',
  borderRadius: '12px',
  overflow: 'hidden',
  position: 'relative',
});

export const teamGraphicImage = style({
  width: '100%',
  height: '100%',
  objectFit: 'contain',
  display: 'block',
});

export const teamButtonsWrap = style({
  width: '100%',
  marginTop: 0,
});

export const sheetSecondaryButton = style({
  width: '100%',
  height: '52px',
  borderRadius: '8px',
  color: `${vars.$color.fg.neutralSubtle} !important`,
  fontSize: '16px !important',
  fontWeight: '700 !important',
});

/** 링크와 정적 장소의 핀·문구를 정렬하며 긴 장소명은 줄바꿈한다. */
export const sessionVenue = style([
  locationRow,
  locationText,
  {
    overflowWrap: 'anywhere',
  },
]);

/** 지도 링크에만 최소 44px 터치 영역과 키보드 포커스 표시를 제공한다. */
export const sessionVenueLink = style([
  sessionVenue,
  {
    minHeight: '44px',
    textDecoration: 'none',
    selectors: {
      '&:focus-visible': { outline: `2px solid ${vars.$color.fg.neutral}`, outlineOffset: '2px' },
    },
  },
]);

/** 오늘·출석 완료 표시가 없는 세션 예정일을 강조한다. */
export const calendarDateBadgeScheduled = style([
  calendarDateBadge,
  { color: vars.$color.fg.brand },
]);

/** 정규 카드의 활성·비활성 버튼을 같은 크기로 유지하고 Android의 중립색을 사용한다. */
export const regularSessionButton = style({
  background: vars.$color.fg.neutral,
  color: vars.$color.bg.layerDefault,
  minHeight: '44px',
  fontSize: vars.$fontSize.t4,
  fontWeight: vars.$fontWeight.bold,
  selectors: {
    '&:disabled': {
      background: vars.$color.fg.neutral,
      color: vars.$color.bg.layerDefault,
      opacity: 0.5,
    },
  },
});

/** 지각 날짜는 오늘 강조와 별개로 중립색 원을 사용한다. */
export const calendarDateBadgeLate = style([
  calendarDateBadge,
  { background: vars.$color.bg.neutralInverted, color: vars.$color.fg.neutralInverted },
]);

/** 날짜 아래의 지각 문구는 색에 의존하지 않고 결과를 구분한다. */
export const calendarLateLabel = style([
  calendarAttendanceLabel,
  { background: vars.$color.bg.neutralWeak, color: vars.$color.fg.neutralSubtle },
]);

/** 결석 날짜는 서버 출결 결과에 따라 위험 색상으로 표시한다. */
export const calendarDateBadgeAbsent = style([
  calendarDateBadge,
  {
    background: vars.$color.bg.criticalSolid,
    color: vars.$color.fg.neutralInverted,
  },
]);

/** 결석 문구는 날짜 열 전체에 표시한다. */
export const calendarAbsenceLabel = style([
  calendarAttendanceLabel,
  {
    background: vars.$color.bg.criticalWeak,
    color: vars.$color.fg.critical,
  },
]);

/** 회식 배너와 세션 카드를 붙이되 배너 링크가 세션의 출석 버튼을 덮지 않도록 분리합니다. */
export const diningSessionGroup = style({ width: '100%' });
export const diningBanner = style({
  display: 'flex',
  alignItems: 'center',
  gap: vars.$dimension.x2,
  minHeight: 44,
  padding: `${vars.$dimension.x2_5} ${vars.$dimension.x4} ${vars.$dimension.x5} ${vars.$dimension.x5}`,
  marginBottom: `calc(${vars.$dimension.x3} * -1)`,
  background: vars.$color.bg.brandSolid,
  color: vars.$color.fg.onBrandSolid,
  borderRadius: `${vars.$radius.r3} ${vars.$radius.r3} 0 0`,
  textDecoration: 'none',
  selectors: {
    '&:focus-visible': { outline: `2px solid ${vars.$color.stroke.focusRing}`, outlineOffset: 2 },
  },
});

const teamAttendanceBannerEntrance = keyframes({
  from: { opacity: 0, transform: 'translateY(6px)' },
  to: { opacity: 1, transform: 'translateY(0)' },
});

/** 팀 인증 배너가 나타날 때만 움직이며 모션 축소 설정에서는 바로 표시한다. */
export const teamAttendanceBanner = style([
  diningBanner,
  {
    '@media': {
      '(prefers-reduced-motion: no-preference)': {
        animation: `${teamAttendanceBannerEntrance} 240ms cubic-bezier(0.22, 1, 0.36, 1)`,
      },
    },
  },
]);
export const diningBannerTitle = style({
  flex: 1,
  minWidth: 0,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});
export const diningBannerAction = style({
  flexShrink: 0,
  textDecoration: 'underline',
  textUnderlineOffset: 2,
});
