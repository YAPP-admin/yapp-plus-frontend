/** 개발 앱의 보호된 상세에서만 서버 명단을 조회하고 검수 화면과 같은 본문을 사용합니다. */
import type { FallbackProps } from 'react-error-boundary';
import { Suspense } from 'react';
import { useActivity, useActivityParams, useFlow, useStepFlow } from '@stackflow/react';
import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { ApiError } from '@yapp-plus/api';
import { participantsOptions, type GatheringParticipantsResponse } from '@yapp-plus/api/generated';
import { Text } from '@yapp-plus/ui';
import { useNativeAuthSession } from '@/features/auth';
import {
  StudyDetailHeader,
  StudyDetailLoading,
  StudyDetailPage,
  type StudyDetail,
} from '@/pages/study-detail';
import { useThrowQueryError } from '@/shared/lib/query-error-policy';
import { ScreenPullToRefresh } from '@/shared/ui/screen-pull-to-refresh';
import { ErrorState } from '@/shared/ui/error-state';
import { LocalErrorBoundary } from '@/shared/ui/local-error-boundary';
import { ActivityScreen } from '../activities/activity-screen';
import { moimThumbnailUrl } from './moim-thumbnail';
import { StudyActivityQuery, studyActivityOptions } from './study-activity-query';

function toStudyDetail(data: GatheringParticipantsResponse): StudyDetail {
  return {
    id: String(data.id),
    title: data.title,
    description: data.subtitle,
    coverUrl: moimThumbnailUrl(data.thumbnailReference),
    participantCount: data.participantCount,
    capacity: data.capacity,

    // 참여자 조회의 모집 상태는 YAP-250 계약 제공 후 연결합니다.
    recruitment: null,
    inquiry: null,
    participants: data.participants.map(({ name, role, generationNumber, position }) => ({
      name,
      position,
      generation: generationNumber,
      isLeader: role === 'LEADER',
    })),
  };
}

/** 직접 진입과 복원에서도 인증된 경우에만 명단을 요청합니다. */
export function StudyDetailActivity() {
  const { gatheringId } = useActivityParams<'StudyDetail'>();
  const { phase } = useNativeAuthSession();
  const flow = useFlow();
  const { isRoot } = useActivity();
  function back() {
    if (isRoot) {
      flow.replace('Tabs', { initialTab: 'community', communityTab: 'moim' });
    } else {
      flow.pop();
    }
  }

  return (
    <ActivityScreen title="소모임" snackbarPosition="safeArea">
      <StudyDetailBody gatheringId={gatheringId} signedIn={phase === 'SIGNED_IN'} onBack={back} />
    </ActivityScreen>
  );
}

type StudyProps = { gatheringId: string; onBack: () => void };

function StudyDetailBody({ gatheringId, signedIn, onBack }: StudyProps & { signedIn: boolean }) {
  if (!signedIn) {
    return (
      <>
        <StudyDetailHeader onBack={onBack} />
        <Text as="p" textStyle="t4Regular">
          YAPP+ 앱에 로그인한 후 모임을 확인할 수 있어요.
        </Text>
      </>
    );
  }

  return (
    <LocalErrorBoundary
      resetKeys={[gatheringId]}
      fallbackRender={renderStudyError.bind(null, onBack)}
    >
      <Suspense fallback={<StudyDetailLoading onBack={onBack} />}>
        <StudyContent gatheringId={gatheringId} onBack={onBack} />
      </Suspense>
    </LocalErrorBoundary>
  );
}

function MissingStudy({ onBack }: { onBack: () => void }) {
  return (
    <ErrorState
      variant="page"
      title="소모임을 찾을 수 없어요"
      description="모임 목록에서 다시 확인해 주세요."
      retryLabel="모임 목록으로"
      onRetry={onBack}
    />
  );
}

function renderStudyError(onBack: () => void, { error, resetErrorBoundary }: FallbackProps) {
  const status = error instanceof ApiError ? error.status : undefined;

  if (status === 400 || status === 404) {
    return <MissingStudy onBack={onBack} />;
  }

  return (
    <>
      <StudyDetailHeader onBack={onBack} />
      <ErrorState
        variant="page"
        title={status === 403 ? '소모임을 볼 권한이 없어요' : '소모임을 불러오지 못했어요'}
        description={status === 403 ? '가입 승인 상태를 확인해 주세요.' : undefined}
        onRetry={resetErrorBoundary}
      />
    </>
  );
}

function StudyContent({ gatheringId, onBack }: StudyProps) {
  const { apiOptions } = useNativeAuthSession();
  const activity = useActivity();
  const { tab } = useActivityParams<'StudyDetail'>();
  const steps = useStepFlow('StudyDetail');
  const selected = activity.steps.at(-1)?.params.tab ?? tab;
  const client = useQueryClient();
  const options = participantsOptions({ ...apiOptions, path: { gatheringId } });
  const query = useSuspenseQuery({ ...options, select: toStudyDetail });
  useThrowQueryError(query);

  // 삭제가 확인된 명단은 일반 재조회 실패와 달리 캐시에서 계속 표시하지 않습니다.
  if (
    query.error instanceof ApiError &&
    [400, 404].includes(query.error.status) &&
    !query.isFetching
  ) {
    throw query.error;
  }
  async function refreshStudy() {
    // 명단 응답에 두 탭이 공유하는 소모임 소개가 포함됩니다.
    await Promise.all([
      client.invalidateQueries({ queryKey: options.queryKey, exact: true }),
      selected === 'activity' &&
        client.invalidateQueries({
          queryKey: studyActivityOptions(gatheringId, apiOptions).queryKey,
          exact: true,
        }),
    ]);
  }

  return (
    <ScreenPullToRefresh onRefresh={refreshStudy}>
      <StudyDetailPage
        study={query.data}
        onBack={onBack}
        selectedTab={selected === 'activity' ? 'activity' : 'participants'}
        onTabChange={(next) =>
          steps.replaceStep({ gatheringId, tab: next }, { targetActivityId: activity.id })
        }
        activityContent={
          <StudyActivityQuery key={gatheringId} gatheringId={gatheringId} onBack={onBack} />
        }
      />
    </ScreenPullToRefresh>
  );
}
