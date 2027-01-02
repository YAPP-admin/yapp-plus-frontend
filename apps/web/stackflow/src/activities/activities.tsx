/** URL·step params를 화면 슬라이스와 연결하며 탭의 선택과 패널 수명을 소유합니다. */
import { lazy, Suspense, useEffect, useState } from 'react';
import { useActivityZIndexBase } from '@seed-design/stackflow';
import { useSuspenseQuery } from '@tanstack/react-query';
import { find5Options } from '@yapp-plus/api/generated';
import { teamAttendanceTargetSchema, type TeamAttendanceReceipt } from '@/features/team-attendance';
import { useActivity, useActivityParams, useStepFlow, useFlow } from '@stackflow/react';
import { teamPhotoDevelopmentEnabled } from './team-photo-development';
import { ActivityScreen } from './activity-screen';
import { StartupContentScope } from '../startup-screen';
import { useSignupFunnel } from './use-signup-funnel';
import { IconChevronLeftLine } from '@karrotmarket/react-monochrome-icon';
import { ActionButton, Icon, Snackbar, useSnackbarAdapter } from '@yapp-plus/ui';
import { AlertsPage } from '@/pages/alerts';
import { AttendanceCompletePage } from '@/pages/attendance-complete';
import { AttendancePage } from '@/pages/attendance';
import { AttendanceRulesPage } from '@/pages/attendance-rules';
import { DevRoutesPage } from '@/pages/dev-routes';
import {
  SettlementEditPage,
  SettlementCreatePage,
  SettlementListLivePage,
  parseSettlementListSelection,
  SettlementSendPage,
  SettlementStatusPage,
} from '@/pages/settlement';
import { DiningListPage, DiningDetailPage, DiningAttendancePage } from '@/pages/dining';
import { HomePage, useAttendanceConfirmation } from '@/pages/home';
import { LoginErrorPage } from '@/pages/login-error';
import { LoginPage } from '@/pages/login';
import { MyPage } from '@/pages/my';
import { NotFoundPage } from '@/pages/not-found';
import { NoticesPage } from '@/pages/notices';
import { SchedulePage } from '@/pages/schedule';
import { SettingsPage } from '@/pages/settings';
import { SignupCompletePage } from '@/pages/signup-complete';
import { SignupPage } from '@/pages/signup';
import { SignupStatusContent } from './signup-status-content';
import { SignupUnregisteredPage } from '@/pages/signup-unregistered';
import { TeamAttendanceCompletePage } from '@/pages/team-attendance-complete';
import { TeamAttendanceErrorPage } from '@/pages/team-attendance-error';
import {
  TeamAttendanceUploadPage,
  TeamMembersLoading,
  TeamMembersError,
  useTeamAttendancePhotoDraft,
} from '@/pages/team-attendance-upload';
import { AuthLayout } from '@/app/layouts/auth-layout';
import { DetailLayout } from '@/app/layouts/detail-layout';
import { PageShell } from '@/app/layouts/page-shell';
import { TabPanel, TabsLayout } from '@/app/layouts/tabs-layout';
import { BackButton } from '@/app/navigation/back-button';
import { iconBackButton } from '@/app/navigation/back-button.css';
import {
  isNoticeCategory,
  isTabName,
  type NoticeCategory,
  type CommunityTab,
  type TabName,
  type TabsState,
} from '@/app/navigation/tab';
import { useTabsUrl } from '@/app/navigation/use-tabs-url';
import { NativeAuthRedirect } from './native-auth-redirect';
import { useNativeAuthSession } from '@/features/auth';
import { staticContentEnabled } from '@/features/static-content';
import { useThrowQueryError } from '@/shared/lib/query-error-policy';
import { LocalErrorBoundary } from '@/shared/ui/local-error-boundary';
import type { FallbackProps } from 'react-error-boundary';

const TAB_TITLES: Record<TabName, string> = {
  home: '홈',
  schedule: '일정',
  notices: '게시판',
  community: '커뮤니티',
  my: '마이페이지',
};

const CommunityMoim =
  import.meta.env.DEV || MOIM_PREVIEW_BUILD_ENABLED
    ? lazy(() =>
        import('../development/community-moim').then((module) => ({
          default: module.CommunityMoim,
        })),
      )
    : null;

export function TabsActivity() {
  const activityParams = useActivityParams<'Tabs'>();
  const activity = useActivity();
  const tabsStep = useStepFlow('Tabs');
  const step = activity.steps.filter((item) => item.id !== activity.id).at(-1);
  const stepParams = readTabsParams(step?.params);
  const initialParams = readTabsParams(activityParams);
  const activeTab = normalizeTab(stepParams.initialTab ?? initialParams.initialTab);
  const tabsState = {
    initialTab: activeTab,
    session: stepParams.session ?? initialParams.session,
    attendance: stepParams.attendance ?? initialParams.attendance,
    noticeCategory: stepParams.noticeCategory ?? initialParams.noticeCategory,
    communityTab: stepParams.communityTab ?? initialParams.communityTab ?? 'dining',
  } satisfies TabsState;
  useTabsUrl(tabsState);

  return (
    <ActivityScreen
      title={TAB_TITLES[activeTab]}
      preventSwipeBack={activityParams.imageId !== undefined}
      scrollLocked={activityParams.imageId !== undefined}
      background={activeTab === 'home' ? 'layerBasement' : 'layerDefault'}
    >
      <TabsLayout
        activeTab={activeTab}
        onTabChange={(initialTab) => {
          tabsStep.replaceStep({ ...tabsState, initialTab }, { targetActivityId: activity.id });
        }}
      >
        <TabPanel tab="home" active={activeTab === 'home'}>
          <StartupContentScope
            activityId={activity.id}
            active={activity.isTop && activeTab === 'home'}
          >
            <HomePage
              initialSession={
                import.meta.env.DEV && import.meta.env.VITE_API_MOCKING === 'true'
                  ? tabsState.session
                  : undefined
              }
              initialAttendance={
                import.meta.env.DEV && import.meta.env.VITE_API_MOCKING === 'true'
                  ? tabsState.attendance
                  : undefined
              }
            />
          </StartupContentScope>
        </TabPanel>
        <TabPanel tab="schedule" active={activeTab === 'schedule'}>
          <SchedulePage />
        </TabPanel>
        <TabPanel tab="notices" active={activeTab === 'notices'}>
          <NoticesPage
            category={tabsState.noticeCategory ?? 'ALL'}
            onCategoryChange={(noticeCategory: NoticeCategory) => {
              tabsStep.replaceStep(
                { ...tabsState, initialTab: 'notices', noticeCategory },
                { targetActivityId: activity.id },
              );
            }}
          />
        </TabPanel>
        <TabPanel tab="community" active={activeTab === 'community'}>
          <DiningListPage
            selectedTab={tabsState.communityTab}
            moimContent={
              CommunityMoim ? (
                <Suspense fallback={null}>
                  <CommunityMoim />
                </Suspense>
              ) : undefined
            }
            onTabChange={(communityTab: CommunityTab) => {
              tabsStep.replaceStep(
                { ...tabsState, initialTab: 'community', communityTab },
                { targetActivityId: activity.id },
              );
            }}
          />
        </TabPanel>
        <TabPanel tab="my" active={activeTab === 'my'}>
          <MyPage />
        </TabPanel>
      </TabsLayout>
    </ActivityScreen>
  );
}

function normalizeTab(value: unknown): TabName {
  return isTabName(value) ? value : 'home';
}

function readTabsParams(params: unknown): TabsState {
  if (!params || typeof params !== 'object') {
    return {};
  }

  const initialTab = 'initialTab' in params ? params.initialTab : undefined;
  const noticeCategory = 'noticeCategory' in params ? params.noticeCategory : undefined;
  const communityTab = 'communityTab' in params ? params.communityTab : undefined;

  return {
    ...(isTabName(initialTab) ? { initialTab } : {}),
    session: 'session' in params && params.session === 'team' ? params.session : undefined,
    attendance:
      'attendance' in params && params.attendance === 'attended' ? params.attendance : undefined,
    ...(isNoticeCategory(noticeCategory) ? { noticeCategory } : {}),
    ...(communityTab === 'dining' || communityTab === 'moim' ? { communityTab } : {}),
  };
}

export function AlertsActivity() {
  return (
    <ActivityScreen title="알림">
      <TabsLayout activeTab={null}>
        <AlertsPage />
      </TabsLayout>
    </ActivityScreen>
  );
}

export function AttendanceActivity() {
  return (
    <ActivityScreen title="출석 내역" preventSwipeBack>
      <PageShell header={null} plain>
        <AttendancePage />
      </PageShell>
    </ActivityScreen>
  );
}

export function AttendanceRulesActivity() {
  return (
    <ActivityScreen title="출석 규칙" preventSwipeBack>
      <DetailLayout>
        <AttendanceRulesPage />
      </DetailLayout>
    </ActivityScreen>
  );
}

export function AttendanceCompleteActivity() {
  const confirmed = useAttendanceConfirmation();

  if (confirmed === null) {
    return <NotFoundActivity />;
  }

  return (
    <ActivityScreen title="출석 완료" showBack={false} preventSwipeBack>
      <PageShell header={null} plain>
        <AttendanceCompletePage />
      </PageShell>
    </ActivityScreen>
  );
}

export function SettingsActivity() {
  return (
    <ActivityScreen title="설정" preventSwipeBack>
      <PageShell header={null} plain>
        <SettingsPage />
      </PageShell>
    </ActivityScreen>
  );
}

export function TeamAttendanceUploadActivity() {
  const { phase } = useNativeAuthSession();
  const activity = useActivity();
  const params = useActivityParams<'TeamAttendanceUpload'>();
  const { sessionId: sessionIdParam } = params;
  const { selectedPhoto, clearPhoto } = useTeamAttendancePhotoDraft();
  const stepFlow = useStepFlow('TeamAttendanceUpload');
  const step = activity.steps.filter((item) => item.id !== activity.id).at(-1);
  const isSubmissionComplete = (step?.params ?? params).stage === 'complete';
  const [receipt, setReceipt] = useState<TeamAttendanceReceipt | null>(null);
  const sessionId = Number(sessionIdParam);
  useEffect(() => clearPhoto, [clearPhoto]);
  useEffect(() => {
    if (isSubmissionComplete) {
      clearPhoto();
    }
  }, [clearPhoto, isSubmissionComplete]);

  if (
    !sessionIdParam ||
    staticContentEnabled() ||
    (phase !== 'SIGNED_IN' && !teamPhotoDevelopmentEnabled()) ||
    (!selectedPhoto && !isSubmissionComplete)
  ) {
    return <NotFoundActivity />;
  }

  if (isSubmissionComplete) {
    return receipt ? (
      <ActivityScreen title="팀 세션 인증 완료" preventSwipeBack>
        <TeamAttendanceCompletePage receipt={receipt} />
      </ActivityScreen>
    ) : (
      <NotFoundActivity />
    );
  }

  return activity.isTop && selectedPhoto ? (
    <ActivityScreen title="팀 세션 인증 사진 올리기" preventSwipeBack>
      <LocalErrorBoundary fallbackRender={renderTeamMembersError}>
        <Suspense fallback={<TeamMembersLoading previewUrl={selectedPhoto.previewUrl} />}>
          <TeamPhotoSubmissionFlow
            sessionId={sessionId}
            onSubmitted={(result) => {
              setReceipt(result);
              stepFlow.replaceStep(
                { sessionId: sessionIdParam, stage: 'complete' },
                { targetActivityId: activity.id },
              );
            }}
          />
        </Suspense>
      </LocalErrorBoundary>
    </ActivityScreen>
  ) : null;
}

function renderTeamMembersError({ resetErrorBoundary }: FallbackProps) {
  return (
    <PageShell header={null} plain>
      <TeamMembersError onRetry={resetErrorBoundary} />
    </PageShell>
  );
}

/** 입력·완료를 한 화면 수명으로 묶고 계정 변경 시 기존 인증 경계가 함께 폐기한다. */
function TeamPhotoSubmissionFlow({
  sessionId,
  onSubmitted,
}: {
  sessionId: number;
  onSubmitted: (receipt: TeamAttendanceReceipt) => void;
}) {
  const { apiOptions } = useNativeAuthSession();
  const teamQuery = useSuspenseQuery(find5Options({ ...apiOptions, path: { sessionId } }));
  useThrowQueryError(teamQuery);
  const { data: team } = teamQuery;
  const target = teamAttendanceTargetSchema.parse({
    sessionId,
    teamId: team.teamId,
    teamName: team.teamName,
    selfMembershipId: team.members.find((member) => member.isMe)?.membershipId ?? 0,
    members: team.members.map((member) => ({
      membershipId: member.membershipId,
      name: member.name,
      positionLabel:
        member.position === null
          ? '—'
          : {
              PM: 'PM',
              DESIGN: 'Design',
              WEB: 'Web',
              MOBILE: 'Mobile',
              ANDROID: 'Android',
              IOS: 'iOS',
              SERVER: 'Server',
              AI_NATIVE: 'AI Native',
            }[member.position],
    })),
  });

  return <TeamAttendanceUploadPage target={target} onSubmitted={onSubmitted} />;
}

export function TeamAttendanceErrorActivity() {
  if (!teamPhotoDevelopmentEnabled()) {
    return <NotFoundActivity />;
  }

  return (
    <ActivityScreen title="팀 세션 인증 오류">
      <TeamAttendanceErrorPage />
    </ActivityScreen>
  );
}

export function LoginActivity() {
  const { error } = useActivityParams<'Login'>();
  const activity = useActivity();

  return (
    <ActivityScreen title="로그인" showBack={false} preventSwipeBack>
      <NativeAuthRedirect target="TABS" when="SIGNED_IN" />
      <NativeAuthRedirect target="REVIEW" when="REVIEW_REQUIRED" />
      <AuthLayout>
        <StartupContentScope activityId={activity.id} active={activity.isTop}>
          <LoginPage initialError={error === 'true'} />
        </StartupContentScope>
      </AuthLayout>
    </ActivityScreen>
  );
}

export function LoginErrorActivity() {
  return (
    <ActivityScreen title="오류 안내" preventSwipeBack>
      <AuthLayout>
        <LoginErrorPage />
      </AuthLayout>
    </ActivityScreen>
  );
}

export function SignupActivity() {
  const funnel = useSignupFunnel();

  return (
    <ActivityScreen title="회원가입" preventSwipeBack>
      <NativeAuthRedirect target="REVIEW" when="REVIEW_REQUIRED" />
      <PageShell
        plain
        backButton={
          funnel.step === 'phone' ? (
            <ActionButton
              type="button"
              className={iconBackButton}
              variant="ghost"
              size="medium"
              layout="iconOnly"
              aria-label="뒤로가기"
              onClick={funnel.back}
            >
              <Icon svg={<IconChevronLeftLine />} />
            </ActionButton>
          ) : (
            <BackButton fallbackActivityName="Login" fallbackActivityParams={{}} iconOnly />
          )
        }
      >
        <SignupPage step={funnel.step} onPhoneStep={funnel.next} onNameStep={funnel.back} />
      </PageShell>
    </ActivityScreen>
  );
}

export function SignupStatusActivity() {
  return (
    <ActivityScreen title="가입 승인 상태" preventSwipeBack>
      <SignupStatusContent />
    </ActivityScreen>
  );
}

export function SignupCompleteActivity() {
  return (
    <ActivityScreen title="가입 완료" showBack={false} preventSwipeBack>
      <AuthLayout>
        <SignupCompletePage />
      </AuthLayout>
    </ActivityScreen>
  );
}

export function SignupUnregisteredActivity() {
  return (
    <ActivityScreen title="미등록 회원 안내" showBack={false} preventSwipeBack>
      <AuthLayout>
        <SignupUnregisteredPage />
      </AuthLayout>
    </ActivityScreen>
  );
}

const TeamAttendanceResultPreview = import.meta.env.DEV
  ? lazy(() =>
      import('@/pages/home').then((module) => ({ default: module.TeamAttendanceResultPreview })),
    )
  : null;

export function DevRoutesActivity() {
  const { isActive } = useActivity();

  return (
    <ActivityScreen title="개발 경로">
      <PageShell>
        <DevRoutesPage
          isActive={isActive}
          resultPreview={
            TeamAttendanceResultPreview && (
              <Suspense fallback={null}>
                <TeamAttendanceResultPreview />
              </Suspense>
            )
          }
        />
      </PageShell>
    </ActivityScreen>
  );
}

export function DiningListActivity() {
  const [communityTab, setCommunityTab] = useState<CommunityTab>('dining');

  return (
    <ActivityScreen title="뒤풀이">
      <PageShell header={null}>
        <DiningListPage selectedTab={communityTab} onTabChange={setCommunityTab} />
      </PageShell>
    </ActivityScreen>
  );
}

export function DiningDetailActivity() {
  const { diningId, source } = useActivityParams<'DiningDetail'>();

  return (
    <ActivityScreen title="뒤풀이" snackbarPosition="safeArea">
      <PageShell header={null} plain>
        <DiningDetailPage diningId={diningId} source={source} />
      </PageShell>
    </ActivityScreen>
  );
}
export function DiningAttendanceActivity() {
  const { diningId } = useActivityParams<'DiningAttendance'>();
  const flow = useFlow();
  const { isRoot, isActive } = useActivity();
  const layerIndex = useActivityZIndexBase();
  const snackbar = useSnackbarAdapter();
  const close = () => {
    if (isRoot) {
      flow.replace('DiningDetail', { diningId });
    } else {
      flow.pop();
    }
  };

  return (
    <DiningAttendancePage
      diningId={diningId}
      open={isActive}
      layerIndex={layerIndex}
      onOpenChange={(open) => {
        if (!open && isActive) {
          close();
        }
      }}
      onSubmitted={(message) => {
        // 화면을 닫아도 유지되는 상위 스낵바 영역에 저장 결과를 표시합니다.
        snackbar.create({
          render: () => (
            <Snackbar message={message} actionLabel="확인" onAction={snackbar.dismiss} />
          ),
        });
        close();
      }}
    />
  );
}

export function NotFoundActivity() {
  return (
    <ActivityScreen title="페이지를 찾을 수 없어요">
      <PageShell>
        <NotFoundPage />
      </PageShell>
    </ActivityScreen>
  );
}

/** 로그인 회원의 정산 등록 단계와 저장 후 상세 복귀를 연결합니다. */
export function SettlementCreateActivity() {
  const flow = useFlow();
  const snackbar = useSnackbarAdapter();
  const { diningId } = useActivityParams<'SettlementCreate'>();
  const activity = useActivity();
  const stepFlow = useStepFlow('SettlementCreate');
  const params = activity.steps.filter((item) => item.id !== activity.id).at(-1)?.params;

  // URL 직접 진입은 명단부터 시작하고, 이 Activity에서 추가한 step만 금액 화면으로 복원합니다.
  const step =
    params && typeof params === 'object' && 'step' in params && params.step === 'amount'
      ? 'amount'
      : 'roster';

  return (
    <ActivityScreen title={step === 'roster' ? '정산할 사람' : '정산하기'} preventSwipeBack>
      <PageShell header={null} plain>
        <SettlementCreatePage
          diningId={diningId}
          onCreated={(count) => {
            snackbar.create({
              render: () => <Snackbar message={`${count}명에게 정산을 요청했어요.`} />,
            });
            flow.replace('DiningDetail', { diningId });
          }}
          step={step}
          onAmountStep={() =>
            stepFlow.pushStep({ diningId, step: 'amount' }, { targetActivityId: activity.id })
          }
          onRosterStep={() => stepFlow.popStep({ targetActivityId: activity.id })}
        />
      </PageShell>
    </ActivityScreen>
  );
}

/** 로그인 회원의 회식별 송금 조회·상태 변경을 연결합니다. */
export function SettlementSendActivity() {
  const { diningId, imageId } = useActivityParams<'SettlementSend'>();

  return (
    <ActivityScreen
      title="뒤풀이 정산"
      preventSwipeBack={imageId !== undefined}
      scrollLocked={imageId !== undefined}
    >
      <PageShell header={null} plain>
        <SettlementSendPage diningId={diningId} />
      </PageShell>
    </ActivityScreen>
  );
}

/** 정산자용 현황을 열고 기존 진입 화면의 탐색 이력을 유지합니다. */
export function SettlementStatusActivity() {
  const { diningId, settlementId, imageId } = useActivityParams<'SettlementStatus'>();

  return (
    <ActivityScreen
      title="정산 현황"
      preventSwipeBack={imageId !== undefined}
      scrollLocked={imageId !== undefined}
    >
      <PageShell header={null} plain>
        <SettlementStatusPage diningId={diningId} settlementId={settlementId} />
      </PageShell>
    </ActivityScreen>
  );
}

/** 수정 초안은 Activity 수명에만 보관하고 저장·취소 후 원래 현황으로 복귀합니다. */
export function SettlementEditActivity() {
  const { diningId, settlementId } = useActivityParams<'SettlementEdit'>();
  const activity = useActivity();
  const steps = useStepFlow('SettlementEdit');
  const flow = useFlow();
  const snackbar = useSnackbarAdapter();
  const params = activity.steps.filter((item) => item.id !== activity.id).at(-1)?.params;
  const step =
    params && typeof params === 'object' && 'step' in params && params.step === 'roster'
      ? 'roster'
      : 'amount';

  return (
    <ActivityScreen title="정산 수정" preventSwipeBack>
      <PageShell header={null} plain>
        <SettlementEditPage
          diningId={diningId}
          settlementId={settlementId}
          step={step}
          onRosterStep={() =>
            steps.pushStep(
              { diningId, settlementId, step: 'roster' },
              { targetActivityId: activity.id },
            )
          }
          onAmountStep={() => steps.popStep({ targetActivityId: activity.id })}
          onSaved={() => {
            snackbar.create({ render: () => <Snackbar message="정산을 수정했어요." /> });
            flow.pop();
          }}
        />
      </PageShell>
    </ActivityScreen>
  );
}

/** URL의 탭·필터를 보존하며 실제 정산 목록을 연결합니다. */
export function SettlementListActivity() {
  const activity = useActivity();
  const steps = useStepFlow('SettlementList');
  const selection = parseSettlementListSelection(activity.steps.at(-1)?.params ?? activity.params);

  return (
    <ActivityScreen title="뒤풀이 정산">
      <PageShell header={null} plain>
        <SettlementListLivePage
          selection={selection}
          onSelectionChange={(value) => steps.replaceStep(value, { targetActivityId: activity.id })}
        />
      </PageShell>
    </ActivityScreen>
  );
}
