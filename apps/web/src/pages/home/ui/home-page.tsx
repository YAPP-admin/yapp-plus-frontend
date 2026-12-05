'use client';

import { ActivityLink } from '@/app/navigation/activity-link';
import { CurrentWeekCard } from './current-week-card';

import { IconLocationpinFill } from '@karrotmarket/react-monochrome-icon';
import {
  HStack,
  VStack,
  HelpBubbleAnchor,
  HelpBubbleCloseButton,
  HelpBubbleArrow,
  HelpBubbleArrowTip,
  HelpBubbleBody,
  HelpBubbleContent,
  HelpBubblePositioner,
  HelpBubbleRoot,
  HelpBubbleTitle,
} from '@seed-design/react';
import { ActionButton, Badge, Text } from '@yapp-plus/ui';
import { useFlow } from '@stackflow/react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from '@/app/navigation/image';
import { TabLink } from '@/app/navigation/tab-link';
import { useNativeAuthSession } from '@/features/auth';
import { staticContentEnabled } from '@/features/static-content';
import { useScreenActiveContext } from '@/shared/lib/screen-activity';
import { useState } from 'react';
import { isAttendanceReportHelpBubbleOpen } from '../model/attendance-report-help-bubble';
import { captureAnalyticsEvent } from '@/shared/lib/analytics/capture';
import { getReportStartProperties } from '../model/attendance-report-analytics';
import { currentWeekQueryOptions } from '../model/current-week-query';
import {
  diningBanner,
  diningBannerTitle,
  diningBannerAction,
  diningSessionGroup,
  attendanceButton,
  attendedBadge,
  attendedSessionButton,
  calendarDateBadge,
  calendarDateBadgeActive,
  calendarDayItem,
  calendarDayLabel,
  calendarWeek,
  container,
  content,
  helpBubbleArrowTip,
  helpBubbleContent,
  helpBubblePositioner,
  helpBubbleTitle,
  locationPin,
  locationRow,
  locationText,
  quickCard,
  quickCardCol,
  quickCardContent,
  quickCardGraphicAttendance,
  quickCardGraphicSession,
  quickCardsGrid,
  quickCardSubtitle,
  quickCardTitle,
  reportCardButton,
  sessionButtonWrapper,
  teamSessionButton,
  sessionCard,
  sessionHeader,
  sessionHeaderTop,
  sessionToggleChip,
  sessionTitle,
  srOnly,
} from './home-page.css';
import { WeeklyNotices } from './weekly-notices';
import { TeamAttendanceResult } from './team-attendance-result';

const weekSchedule = [
  { day: '일', date: 1, isToday: false, attended: false },
  { day: '월', date: 2, isToday: false, attended: false },
  { day: '화', date: 3, isToday: false, attended: false },
  { day: '수', date: 4, isToday: false, attended: false },
  { day: '목', date: 5, isToday: false, attended: false },
  { day: '금', date: 6, isToday: false, attended: false },
  { day: '토', date: 7, isToday: true, attended: false },
];

type AttendanceState = 'available' | 'attended';

function getReportCardCopy(canOpenReport: boolean, hasNoSession: boolean) {
  if (canOpenReport && hasNoSession) {
    return { actionLabel: '출결 보고 · 보고할 세션 없음', subtitle: '보고할 세션 없음' };
  }
  if (canOpenReport) {
    return { actionLabel: '출결 보고하기', subtitle: '보고하기' };
  }
  return { actionLabel: '출결 보고 준비 중', subtitle: '준비 중' };
}

function AttendanceReportQuickCard({
  canOpenReport,
  onOpenReport,
}: {
  canOpenReport: boolean;
  onOpenReport: () => void;
}) {
  const active = useScreenActiveContext();
  const { apiOptions } = useNativeAuthSession();
  const client = useQueryClient();
  const week = useQuery({ ...currentWeekQueryOptions(apiOptions), enabled: canOpenReport });
  const handleOpenReport = () => {
    captureAnalyticsEvent(client, {
      name: 'attendance_report_started',
      properties: {
        ...getReportStartProperties(week.data?.session, undefined),
        entry: 'home',
      },
    });
    onOpenReport();
  };
  const hasNoSession = week.isSuccess && week.data.session === null;
  const disabled = !canOpenReport || hasNoSession;
  const shouldShowHelpBubble =
    !disabled && active && week.data && isAttendanceReportHelpBubbleOpen(week.data);
  const reportCopy = getReportCardCopy(canOpenReport, hasNoSession);
  const button = (
    <ActionButton
      variant="ghost"
      size="small"
      type="button"
      className={reportCardButton}
      disabled={disabled}
      onClick={handleOpenReport}
      aria-label={reportCopy.actionLabel}
      data-testid="report-attendance-button"
    >
      <span className={quickCard}>
        <span className={quickCardContent}>
          <span className={quickCardTitle}>출결 보고</span>
          <span className={quickCardSubtitle}>{reportCopy.subtitle}</span>
        </span>
        <Image
          src="/images/home/graphic-spot-attendance.svg"
          alt=""
          width={150}
          height={106}
          className={quickCardGraphicAttendance}
        />
      </span>
    </ActionButton>
  );

  if (!shouldShowHelpBubble) {
    return button;
  }

  // 탭이 가려진 동안에는 위치 계산 요소까지 제거해 0px 가용 폭이 복귀 화면에 남지 않게 한다.
  return (
    <HelpBubbleRoot defaultOpen closeOnInteractOutside={false} placement="bottom" gutter={6}>
      <HelpBubbleAnchor asChild>{button}</HelpBubbleAnchor>

      <HelpBubblePositioner className={helpBubblePositioner}>
        <HelpBubbleContent className={helpBubbleContent}>
          <HelpBubbleArrow>
            <HelpBubbleArrowTip className={helpBubbleArrowTip} />
          </HelpBubbleArrow>
          <HelpBubbleBody>
            <HelpBubbleTitle className={helpBubbleTitle}>
              세션 시작 전에{'\n'}미리 보고해 주세요
            </HelpBubbleTitle>
          </HelpBubbleBody>
        </HelpBubbleContent>
      </HelpBubblePositioner>
    </HelpBubbleRoot>
  );
}

export function HomePage({
  initialSession,
  initialAttendance,
  dining,
}: {
  initialSession?: 'team';
  initialAttendance?: 'attended';
  /** 홈 노출 대상으로 선택된 회식입니다. 없으면 배너를 표시하지 않습니다. */
  dining?: { id: string; title: string };
} = {}) {
  const flow = useFlow();
  const { isNative } = useNativeAuthSession();
  const canPreview = import.meta.env.DEV && import.meta.env.VITE_API_MOCKING === 'true';
  const canOpenReport = !staticContentEnabled() && isNative;
  const [internalSessionMode, setInternalSessionMode] = useState<'team' | 'offline' | null>(null);
  const showDemo =
    canPreview && Boolean(internalSessionMode ?? initialSession ?? initialAttendance);
  const isTeamSession =
    (internalSessionMode ?? (initialSession === 'team' ? 'team' : 'offline')) === 'team';

  const attendanceState: AttendanceState =
    initialAttendance === 'attended' ? 'attended' : 'available';

  function openCodeSheet() {
    if (canPreview) {
      flow.push('AttendanceCode', {});
    }
  }

  function handleOpenReport() {
    if (canOpenReport) {
      flow.push('AttendanceReport', {});
    }
  }

  function openTeamGuide() {
    if (canPreview) {
      flow.push('TeamAttendanceGuide', { sessionId: '1' });
    }
  }

  function renderSessionActionButton() {
    if (attendanceState === 'attended') {
      return (
        <ActionButton
          variant="neutralWeak"
          size="medium"
          disabled
          className={attendedSessionButton}
        >
          {isTeamSession ? '인증 사진 검토 중' : '출석했어요!'}
        </ActionButton>
      );
    }

    // 팀 세션일 때: 피그마 #810:11509 규격 ("인증 사진 올리기" + 하단 툴팁)
    if (isTeamSession) {
      return (
        <div className={sessionButtonWrapper}>
          <HelpBubbleRoot unmountOnExit defaultOpen placement="bottom" gutter={6}>
            <HelpBubbleAnchor asChild>
              <HelpBubbleCloseButton asChild>
                <ActionButton
                  variant="neutralSolid"
                  size="medium"
                  className={teamSessionButton}
                  onClick={openTeamGuide}
                >
                  인증 사진 올리기
                </ActionButton>
              </HelpBubbleCloseButton>
            </HelpBubbleAnchor>

            <HelpBubblePositioner className={helpBubblePositioner}>
              <HelpBubbleContent className={helpBubbleContent}>
                <HelpBubbleArrow>
                  <HelpBubbleArrowTip className={helpBubbleArrowTip} />
                </HelpBubbleArrow>
                <HelpBubbleBody>
                  <HelpBubbleTitle className={helpBubbleTitle}>
                    팀원 중 한 명만{'\n'}인증하면 돼요
                  </HelpBubbleTitle>
                </HelpBubbleBody>
              </HelpBubbleContent>
            </HelpBubblePositioner>
          </HelpBubbleRoot>
        </div>
      );
    }

    return (
      <ActionButton
        variant="neutralSolid"
        size="medium"
        className={attendanceButton}
        onClick={openCodeSheet}
      >
        출석하기
      </ActionButton>
    );
  }

  return (
    <VStack as="main" className={container}>
      <h1 className={srOnly}>홈</h1>
      {!showDemo && !staticContentEnabled() && <TeamAttendanceResult />}

      <VStack gap="x10" className={content}>
        <VStack as="section" gap="x2_5" aria-label="세션 및 바로가기">
          <div className={diningSessionGroup}>
            {dining && (
              <ActivityLink
                activityName="DiningDetail"
                activityParams={{ diningId: dining.id }}
                className={diningBanner}
              >
                <Text textStyle="t3Bold" className={diningBannerTitle}>
                  {dining.title}
                </Text>
                <Text textStyle="t2Regular" className={diningBannerAction}>
                  투표하기
                </Text>
              </ActivityLink>
            )}
            {showDemo ? (
              <div className={sessionCard}>
                <div className={sessionHeader}>
                  <div className={sessionHeaderTop}>
                    <div className={locationRow}>
                      <span className={locationPin} aria-hidden="true">
                        <IconLocationpinFill width={14} height={14} />
                      </span>
                      <span className={locationText}>
                        {isTeamSession ? '팀별 자율 장소' : 'DMC 첨단산업센터'}
                      </span>
                    </div>
                    <ActionButton
                      variant="ghost"
                      size="small"
                      type="button"
                      className={sessionToggleChip}
                      onClick={() => setInternalSessionMode(isTeamSession ? 'offline' : 'team')}
                      aria-label={
                        isTeamSession ? '정기 세션 화면으로 전환' : '팀 세션 화면으로 전환'
                      }
                    >
                      {isTeamSession ? '정기 세션 보기' : '팀 세션 보기'}
                    </ActionButton>
                  </div>
                  <h2 className={sessionTitle}>
                    {isTeamSession
                      ? '이번 주는 팀 세션이에요'
                      : '이번 주는 유저 플로우 리뷰 세션이에요'}
                  </h2>
                </div>

                <div className={calendarWeek} aria-label="주간 일정">
                  {weekSchedule.map((item) => {
                    const isAttended = item.isToday && attendanceState === 'attended';
                    return (
                      <div key={item.day} className={calendarDayItem}>
                        <span className={calendarDayLabel}>{item.day}</span>
                        <span
                          className={item.isToday ? calendarDateBadgeActive : calendarDateBadge}
                        >
                          {item.date}
                        </span>
                        {isAttended && (
                          <Badge variant="weak" tone="brand" className={attendedBadge}>
                            출석
                          </Badge>
                        )}
                      </div>
                    );
                  })}
                </div>

                {renderSessionActionButton()}
              </div>
            ) : (
              <CurrentWeekCard />
            )}
          </div>

          <HStack
            as="nav"
            gap="x2_5"
            align="stretch"
            className={quickCardsGrid}
            aria-label="홈 바로가기"
          >
            <VStack className={quickCardCol}>
              <TabLink tab="schedule" className={quickCard} aria-label="전체 세션 확인하기">
                <div className={quickCardContent}>
                  <p className={quickCardTitle}>전체 세션</p>
                  <p className={quickCardSubtitle}>확인하기</p>
                </div>
                <Image
                  src="/images/home/graphic-spot-session.svg"
                  alt=""
                  width={150}
                  height={106}
                  className={quickCardGraphicSession}
                />
              </TabLink>
            </VStack>

            <VStack className={quickCardCol}>
              <AttendanceReportQuickCard
                canOpenReport={canOpenReport}
                onOpenReport={handleOpenReport}
              />
            </VStack>
          </HStack>
        </VStack>

        <WeeklyNotices />
      </VStack>
    </VStack>
  );
}
