/** 개발 앱에서 모임의 현재 작성 권한과 주차를 확인하고 신규 인증을 등록합니다. */
import { useActivity, useActivityParams, useFlow } from '@stackflow/react';
import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';
import { ApiError } from '@yapp-plus/api';
import {
  create1,
  zErrorResponse,
  zGatheringPostEditRequest,
  type GatheringActivityResponse,
} from '@yapp-plus/api/generated';
import type { AuthResult } from '@yapp-plus/app-bridge';
import { useLayoutEffect, useRef, useState } from 'react';
import { nativeSessionQueryKey, useNativeAuthSession } from '@/features/auth';
import {
  StudyCertComposePage,
  useStudyCertCreationPhotoUpload,
  type StudyCertSubmission,
} from '@/pages/study-cert-compose';
import { getPhotoValidationError } from '@/features/moim-post-editor';
import { currentStudyWeek, StudyCertLoading } from '@/pages/study-detail';
import { ErrorState } from '@/shared/ui/error-state';
import { ActivityScreen } from '../activities/activity-screen';
import { studyActivityOptions } from './study-activity-query';

type Props = { gatheringId: string; onBack: () => void };

/** 검수 경로와 달리 로그인한 회원의 실제 활동 정보만 사용합니다. */
export function StudyCertComposeActivity() {
  const { gatheringId } = useActivityParams<'StudyCertCompose'>();
  const { phase, session } = useNativeAuthSession();
  const { isRoot } = useActivity();
  const flow = useFlow();
  function back() {
    if (isRoot) {
      flow.replace('StudyDetail', { gatheringId, tab: 'activity' });
    } else {
      flow.pop();
    }
  }

  return (
    <ActivityScreen title="인증하기">
      {phase === 'SIGNED_IN' &&
      session &&
      /^[1-9]\d*$/.test(gatheringId) &&
      Number.isSafeInteger(Number(gatheringId)) ? (
        <ComposeContent
          key={JSON.stringify([session.userId, session.sessionId, gatheringId])}
          gatheringId={gatheringId}
          onBack={back}
        />
      ) : (
        <Unavailable onBack={back} />
      )}
    </ActivityScreen>
  );
}

function Unavailable({ onBack }: Pick<Props, 'onBack'>) {
  return (
    <ErrorState
      variant="page"
      title="지금은 활동 인증을 등록할 수 없어요"
      description="소모임에서 작성 권한을 확인해 주세요."
      retryLabel="뒤로가기"
      onRetry={onBack}
    />
  );
}

function ComposeContent({ gatheringId, onBack }: Props) {
  const { apiOptions } = useNativeAuthSession();
  const activity = useInfiniteQuery({
    ...studyActivityOptions(gatheringId, apiOptions),
    refetchOnMount: 'always',
  });

  // 이전에 열었던 목록의 작성 권한이나 주차로 새 초안을 시작하지 않습니다.
  if (!activity.isFetchedAfterMount || activity.isPending) {
    return <StudyCertLoading onBack={onBack} />;
  }
  const first = activity.data?.pages[0];

  if (!first) {
    if (
      activity.error instanceof ApiError &&
      [400, 403, 404, 409].includes(activity.error.status)
    ) {
      return <Unavailable onBack={onBack} />;
    }

    return (
      <ErrorState
        variant="page"
        title="활동 기록을 불러오지 못했어요"
        onRetry={() => void activity.refetch()}
      />
    );
  }

  return (
    <ComposeForm
      gatheringId={gatheringId}
      onBack={onBack}
      activity={first}
      failed={activity.isError}
    />
  );
}

class CreateFailure extends Error {
  readonly reason: 'retry' | 'closed' | 'unknown' | 'week' | 'photos';

  constructor(message: string, reason: CreateFailure['reason'] = 'retry') {
    super(message);
    this.reason = reason;
  }
}

function requestFailure(error: unknown, submitted: boolean) {
  if (error instanceof ApiError) {
    if (error.status === 401) {
      return new ApiError(401, undefined);
    }
    const result = zErrorResponse.pick({ code: true }).safeParse(error.body);

    if (result.data?.code === 'GATHERING_POST_FUTURE_WEEK') {
      return new CreateFailure('선택한 주차를 다시 확인해 주세요.', 'week');
    }

    if (result.data?.code === 'INVALID_GATHERING_PHOTO_UPLOAD') {
      return new CreateFailure('사진을 다시 업로드해 주세요.', 'photos');
    }

    if ([403, 404, 409].includes(error.status)) {
      return new CreateFailure('지금은 활동 인증을 등록할 수 없어요.', 'closed');
    }

    if (error.status === 400 || error.status === 415) {
      return new CreateFailure('사진과 작성 내용을 확인해 주세요.');
    }
  }

  if (submitted) {
    return new CreateFailure(
      '등록 결과를 확인하지 못했어요. 활동 탭에서 확인해 주세요.',
      'unknown',
    );
  }

  return new CreateFailure('사진을 업로드하지 못했어요. 다시 시도해 주세요.');
}

function ComposeForm({
  gatheringId,
  onBack,
  activity,
  failed,
}: Props & { activity: GatheringActivityResponse; failed: boolean }) {
  const { apiOptions, session } = useNativeAuthSession();
  const { isActive } = useActivity();
  const client = useQueryClient();
  const { queryKey } = studyActivityOptions(gatheringId, apiOptions);
  const currentWeek = currentStudyWeek(activity);
  const canWrite = !failed && currentWeek !== undefined;

  // 작성 가능한 모임의 weeks는 1주차부터 이번 주까지입니다. 재조회 후에도 사용자의 선택을 유지합니다.
  const [initialWeekId] = useState(() => (canWrite ? String(currentWeek) : ''));
  const upload = useStudyCertCreationPhotoUpload({ gatheringId, canWrite: canWrite && isActive });
  const attemptRef = useRef<StudyCertSubmission | null>(null);
  useLayoutEffect(() => {
    if (!isActive) {
      return undefined;
    }

    return () => {
      attemptRef.current = null;
    };
  }, [isActive]);

  function currentSession() {
    const current = client.getQueryData<AuthResult>(nativeSessionQueryKey);

    // アカウント境界は送信済み Mutation を取り消せないため、結果の反映前にも確認します。
    return (
      !!attemptRef.current &&
      current?.status === 'SIGNED_IN' &&
      current.session.userId === session?.userId &&
      current.session.sessionId === session.sessionId
    );
  }

  function allowed(weekId: string) {
    const latest = client.getQueryState<InfiniteData<GatheringActivityResponse>>(queryKey);
    const first = latest?.data?.pages[0];

    return (
      currentSession() &&
      latest?.status === 'success' &&
      first?.canWrite &&
      first.weeks.some(({ week }) => String(week) === weekId)
    );
  }

  const refresh = () => void client.invalidateQueries({ queryKey, exact: true });
  const mutation = useMutation({
    retry: false,
    gcTime: 0,
    networkMode: 'always',

    // 파일과 서명 URL이 포함된 요청·응답은 Mutation 변수나 결과로 보존하지 않습니다.
    mutationFn: async () => {
      const active = attemptRef.current;

      if (!active || !allowed(active.weekId)) {
        throw new CreateFailure('작성 권한과 주차를 확인해 주세요.');
      }
      const { draft, weekId } = active;
      let photoReferences: string[];

      try {
        photoReferences = await upload.mutateAsync(draft.photos);
      } catch (error) {
        throw requestFailure(error, false);
      }

      const body = zGatheringPostEditRequest.safeParse({
        weekNumber: Number(weekId),
        body: draft.body.trim() ? draft.body : null,
        photoReferences,
      });

      if (!body.success || !allowed(weekId)) {
        throw new CreateFailure('작성 권한과 주차를 확인해 주세요.');
      }

      try {
        const result = await create1({
          ...apiOptions,
          path: { gatheringId },
          body: body.data,
          throwOnError: true,
        });

        if (result.response.status !== 201 || !result.data) {
          throw new Error('소모임 인증 생성 응답이 올바르지 않습니다.');
        }
      } catch (error) {
        throw requestFailure(error, true);
      }
    },
    onSuccess: () => {
      if (currentSession()) {
        refresh();
        onBack();
      }
    },
    onError: (error: CreateFailure | ApiError) => {
      if (!currentSession() || error instanceof ApiError) {
        return;
      }

      if (error.reason === 'photos') {
        upload.clearUploaded();
      }

      if (['unknown', 'closed', 'week'].includes(error.reason)) {
        refresh();
      }
    },
    onSettled: () => {
      attemptRef.current = null;
    },
  });

  if (!initialWeekId) {
    return <Unavailable onBack={onBack} />;
  }
  const failure = mutation.error;
  const blocked =
    failure instanceof ApiError || failure?.reason === 'closed' || failure?.reason === 'unknown';
  const error =
    failure instanceof ApiError
      ? '로그인 상태를 확인해 주세요.'
      : (failure?.message ?? (canWrite ? undefined : '작성 권한과 주차를 다시 확인해 주세요.'));

  return (
    <StudyCertComposePage
      studyId={gatheringId}
      weeks={activity.weeks.map(({ week }) => ({ id: String(week), weekLabel: `${week}주차` }))}
      initialWeekId={initialWeekId}
      requirements={{ minPhotos: 1, bodyRequired: false }}
      validateFile={getPhotoValidationError}
      pending={mutation.isPending}
      error={error}
      canCreateCertification={canWrite && !blocked && !mutation.isSuccess && isActive}
      onCancel={onBack}
      onSubmit={(submission) => {
        if (attemptRef.current || blocked || !canWrite || !isActive || mutation.isSuccess) {
          return;
        }
        attemptRef.current = submission;
        mutation.mutate();
      }}
    />
  );
}
