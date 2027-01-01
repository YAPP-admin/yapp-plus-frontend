/** 개발 앱의 보호된 번개 상세에서 본문과 참여 명단을 함께 조회합니다. */
import { Suspense } from 'react';
import type { FallbackProps } from 'react-error-boundary';
import { useActivity, useActivityParams, useFlow } from '@stackflow/react';
import { useQueryClient, useSuspenseQueries } from '@tanstack/react-query';
import { ApiError } from '@yapp-plus/api';
import { detailOptions, participantsOptions } from '@yapp-plus/api/generated';
import { Text } from '@yapp-plus/ui';
import { useNativeAuthSession } from '@/features/auth';
import { FlashDetailHeader, FlashDetailLoading, FlashDetailPage } from '@/pages/flash-detail';
import {
  formatKoreanDate,
  formatKoreanDateTime,
  nextKoreanMidnight,
  parseKoreanTimestamp,
} from '@/shared/lib/korean-date-time';
import { useThrowQueryError } from '@/shared/lib/query-error-policy';
import { LocalErrorBoundary } from '@/shared/ui/local-error-boundary';
import { ErrorState } from '@/shared/ui/error-state';
import { ActivityScreen } from '../activities/activity-screen';
import { moimThumbnailUrl } from './moim-thumbnail';

type FlashProps = { impromptuId: string; onBack: () => void };

/** 직접 진입과 이력 복원 모두 인증된 회원에게만 실제 조회를 허용합니다. */
export function FlashDetailActivity() {
  const { impromptuId } = useActivityParams<'FlashDetail'>();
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
    <ActivityScreen title="번개" snackbarPosition="safeArea">
      {phase === 'SIGNED_IN' ? (
        <LocalErrorBoundary
          resetKeys={[impromptuId]}
          fallbackRender={renderFlashError.bind(null, back)}
        >
          <Suspense fallback={<FlashDetailLoading onBack={back} />}>
            <FlashContent impromptuId={impromptuId} onBack={back} />
          </Suspense>
        </LocalErrorBoundary>
      ) : (
        <>
          <FlashDetailHeader onBack={back} />
          <Text as="p" textStyle="t4Regular">
            YAPP+ 앱에 로그인한 후 모임을 확인할 수 있어요.
          </Text>
        </>
      )}
    </ActivityScreen>
  );
}

function renderFlashError(onBack: () => void, { error, resetErrorBoundary }: FallbackProps) {
  const status = error instanceof ApiError ? error.status : undefined;

  if (status === 400 || status === 404) {
    return (
      <ErrorState
        variant="page"
        title="번개를 찾을 수 없어요"
        description="모임 목록에서 다시 확인해 주세요."
        retryLabel="모임 목록으로"
        onRetry={onBack}
      />
    );
  }

  return (
    <>
      <FlashDetailHeader onBack={onBack} />
      <ErrorState
        variant="page"
        title={status === 403 ? '번개를 볼 권한이 없어요' : '번개를 불러오지 못했어요'}
        description={status === 403 ? '가입 승인 상태를 확인해 주세요.' : undefined}
        onRetry={resetErrorBoundary}
      />
    </>
  );
}

function FlashContent({ impromptuId, onBack }: FlashProps) {
  const { apiOptions } = useNativeAuthSession();
  const client = useQueryClient();
  const detail = detailOptions({ ...apiOptions, path: { impromptuId } });
  const roster = participantsOptions({ ...apiOptions, path: { id: impromptuId } });
  const [info, members] = useSuspenseQueries({
    queries: [detail, roster],
  });
  useThrowQueryError([info, members]);

  async function refresh() {
    await Promise.all(
      [detail.queryKey, roster.queryKey].map((queryKey) =>
        client.invalidateQueries({ queryKey, exact: true }),
      ),
    );
  }

  const { data } = info;
  const { startsDate, startsTime, recruitmentStatus, recruitmentDeadlineAt } = data;
  const pastAt =
    startsDate &&
    (startsTime == null
      ? nextKoreanMidnight(startsDate)
      : parseKoreanTimestamp(startsDate, startsTime));
  const recruitment = { RECRUITING: 'open', CLOSED: 'closed' } as const;

  // 명단에 회원 ID가 없어 읽기 전용 행의 키로만 응답 순서를 사용합니다.
  const participants = members.data.participants?.map((member, index) => ({
    ...member,
    id: `${impromptuId}:${index}`,
    teamName: member.teamName ?? null,
    position: member.position ?? null,
  }));
  const me = participants?.find((member) => member.isMe);

  return (
    <FlashDetailPage
      flash={{
        id: impromptuId,
        title: data.title,
        description: data.body,
        coverUrl: moimThumbnailUrl(data.thumbnailUrl ?? ''),
        dateLabel: startsDate && formatKoreanDate(startsDate),
        time: startsTime?.slice(0, 5) ?? null,
        deadlineLabel:
          recruitmentDeadlineAt && formatKoreanDateTime(Date.parse(recruitmentDeadlineAt)).slice(5),
        manuallyClosedAtLabel: data.manuallyClosedAt
          ? formatKoreanDateTime(Date.parse(data.manuallyClosedAt)).slice(5)
          : undefined,
        capacity: data.capacity,
        participantCount: members.data.participantCount ?? data.participantCount,
        openChatUrl: me ? (data.openChatUrl ?? undefined) : undefined,
        participants,
      }}
      recruitment={recruitmentStatus && recruitment[recruitmentStatus]}
      isParticipating={!!me}
      isHost={me?.isHost ?? false}
      isPast={typeof pastAt === 'number' && info.dataUpdatedAt >= pastAt}
      onBack={onBack}
      onRefresh={refresh}
    />
  );
}
