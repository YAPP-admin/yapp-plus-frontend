/** 개발 앱의 인증 글과 현재 참여 권한을 확인한 뒤 편집 초안을 엽니다. */
import { useActivity, useActivityParams, useFlow, useStack } from '@stackflow/react';
import {
  useMutation,
  useQueryClient,
  useSuspenseInfiniteQuery,
  useSuspenseQuery,
} from '@tanstack/react-query';
import { ApiError } from '@yapp-plus/api';
import {
  edit,
  readPost,
  readPostOptions,
  readPostQueryKey,
  read1InfiniteQueryKey,
  zErrorResponse,
  zGatheringPostEditRequest,
} from '@yapp-plus/api/generated';
import { Suspense, useEffect, useRef, useState } from 'react';
import type { FallbackProps } from 'react-error-boundary';
import { nativeSessionQueryKey, useNativeAuthSession } from '@/features/auth';
import type { AuthResult } from '@yapp-plus/app-bridge';
import {
  StudyCertEditPage,
  useStudyCertPhotoUpload,
  type StudyCertEditSubmission,
} from '@/pages/study-cert-edit';
import { StudyCertLoading, toCertificationPost } from '@/pages/study-detail';
import { ErrorState } from '@/shared/ui/error-state';
import { LocalErrorBoundary } from '@/shared/ui/local-error-boundary';
import { ActivityScreen } from '../activities/activity-screen';
import { studyActivityOptions } from './study-activity-query';

type Props = { gatheringId: string; postId: string; onBack: () => void };

class UnconfirmedEditError extends Error {
  constructor() {
    super('수정 결과를 확인하지 못했어요. 이전 화면에서 확인해 주세요.');
  }
}

/** 검수 패널과 분리된 보호 경로입니다. 취소 시 목록 또는 글 상세로 돌아갑니다. */
export function StudyCertEditActivity() {
  const { gatheringId, postId } = useActivityParams<'StudyCertEdit'>();
  const { phase } = useNativeAuthSession();
  const { isRoot } = useActivity();
  const flow = useFlow();
  function back() {
    if (isRoot) {
      flow.replace('StudyCertDetail', { gatheringId, postId });
    } else {
      flow.pop();
    }
  }

  return (
    <ActivityScreen title="인증 수정">
      {phase === 'SIGNED_IN' ? (
        <LocalErrorBoundary
          resetKeys={[gatheringId, postId]}
          fallbackRender={renderEditError.bind(null, back)}
        >
          <Suspense fallback={<StudyCertLoading onBack={back} />}>
            <EditContent
              key={JSON.stringify([gatheringId, postId])}
              gatheringId={gatheringId}
              postId={postId}
              onBack={back}
            />
          </Suspense>
        </LocalErrorBoundary>
      ) : (
        <EditUnavailable title="YAPP+ 앱에 로그인한 후 수정할 수 있어요" onBack={back} />
      )}
    </ActivityScreen>
  );
}

function EditUnavailable({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <ErrorState
      variant="page"
      title={title}
      description="이전 화면에서 다시 확인해 주세요."
      retryLabel="뒤로가기"
      onRetry={onBack}
    />
  );
}

function renderEditError(onBack: () => void, { error, resetErrorBoundary }: FallbackProps) {
  if (error instanceof ApiError) {
    if (error.status === 400 || error.status === 404) {
      return <EditUnavailable title="인증 글을 찾을 수 없어요" onBack={onBack} />;
    }
    if (error.status === 403 || error.status === 409) {
      return <EditUnavailable title="인증 글을 수정할 수 없어요" onBack={onBack} />;
    }
  }
  return (
    <ErrorState
      variant="page"
      title="수정할 인증 글을 불러오지 못했어요"
      onRetry={resetErrorBoundary}
    />
  );
}

function EditContent({ gatheringId, postId, onBack }: Props) {
  const { session, apiOptions } = useNativeAuthSession();
  const client = useQueryClient();
  const flow = useFlow();
  const parent = useStack()
    .activities.filter((item) => !item.transitionState.startsWith('exit'))
    .at(-2);
  const [error, setError] = useState('');
  const [uncertain, setUncertain] = useState(false);
  const attempt = useRef<StudyCertEditSubmission | null>(null);
  const controller = useRef<AbortController | null>(null);
  const { data: detail } = useSuspenseQuery({
    ...readPostOptions({ ...apiOptions, path: { gatheringId, postId } }),
    refetchOnMount: 'always',
    gcTime: 0,
  });
  const { data: activity } = useSuspenseInfiniteQuery({
    ...studyActivityOptions(gatheringId, apiOptions),
    refetchOnMount: 'always',
  });
  const first = activity.pages[0];
  const post = toCertificationPost(gatheringId, detail, session?.userId, first?.canWrite ?? false);
  const upload = useStudyCertPhotoUpload({
    gatheringId,
    post: detail,
    canWrite: first?.canWrite ?? false,
    uploadOrigin: import.meta.env.VITE_MOIM_PHOTO_UPLOAD_ORIGIN,
  });
  useEffect(() => {
    const active = new AbortController();
    controller.current = active;
    return () => {
      active.abort();
      controller.current = null;
    };
  }, []);
  function currentSession() {
    const current = client.getQueryData<AuthResult>(nativeSessionQueryKey);
    return (
      !!controller.current &&
      !controller.current.signal.aborted &&
      current?.status === 'SIGNED_IN' &&
      current.session.userId === session?.userId &&
      current.session.sessionId === session?.sessionId
    );
  }
  const mutation = useMutation({
    networkMode: 'always',
    retry: false,
    gcTime: 0,
    mutationFn: async () => {
      const submission = attempt.current;
      const signal = controller.current?.signal;
      if (!submission || !signal) {
        throw new Error('수정 내용을 확인해 주세요.');
      }
      if (detail.photoUrls.length !== detail.photoReferences.length) {
        throw new Error('사진 정보를 다시 확인해 주세요.');
      }
      const retained = (submission.draft.savedPhotos ?? []).map((photo) => photo.reference);
      if (retained.some((reference) => !reference)) {
        throw new Error('사진 정보를 다시 확인해 주세요.');
      }
      let uploaded: string[] = [];
      try {
        uploaded = submission.draft.photos.length
          ? await upload.mutateAsync(submission.draft.photos)
          : [];
      } catch (cause) {
        if (cause instanceof ApiError) {
          throw cause;
        }
        // 전송 오류에 포함될 수 있는 서명 URL을 오류 수집에 넘기지 않습니다.
        // oxlint-disable-next-line eslint/preserve-caught-error -- 전송 정보 보호
        throw new Error('사진을 업로드하지 못했어요. 다시 시도해 주세요.');
      }
      signal.throwIfAborted();
      const result = zGatheringPostEditRequest.safeParse({
        weekNumber: Number(submission.weekId),
        body: submission.draft.body.trim() ? submission.draft.body : null,
        photoReferences: [...retained, ...uploaded],
      });
      if (!result.success) {
        throw new Error('수정 내용을 확인해 주세요.');
      }
      const body = result.data;
      try {
        await edit({
          ...apiOptions,
          path: { gatheringId, postId },
          body,
          signal,
          throwOnError: true,
        });
      } catch (cause) {
        if (cause instanceof ApiError && cause.status < 500) {
          const parsed = zErrorResponse.safeParse(cause.body);
          throw new ApiError(cause.status, parsed.success ? { code: parsed.data.code } : undefined);
        }
        try {
          const latest = await readPost({
            ...apiOptions,
            path: { gatheringId, postId },
            signal,
            throwOnError: true,
          });
          if (
            latest.data.week === body.weekNumber &&
            latest.data.body === body.body &&
            JSON.stringify(latest.data.photoReferences) === JSON.stringify(body.photoReferences)
          ) {
            return;
          }
        } catch {
          throw new UnconfirmedEditError();
        }
        // 요청 오류에는 본문이나 사진 정보가 포함될 수 있어 보관하지 않습니다.
        // oxlint-disable-next-line eslint/preserve-caught-error -- 원본 요청 정보 보호
        throw new Error('저장된 내용이 달라요. 확인 후 다시 시도해 주세요.');
      }
    },
  });
  async function submit(submission: StudyCertEditSubmission) {
    if (attempt.current || uncertain || !currentSession()) {
      return;
    }
    attempt.current = submission;
    setError('');
    try {
      await mutation.mutateAsync();
      if (!currentSession()) {
        return;
      }
      void client.invalidateQueries({
        queryKey: readPostQueryKey({ path: { gatheringId, postId } }),
      });
      void client.invalidateQueries({ queryKey: read1InfiniteQueryKey({ path: { gatheringId } }) });
      if (parent?.name === 'StudyCertDetail') {
        onBack();
      } else {
        flow.replace('StudyCertDetail', { gatheringId, postId });
      }
    } catch (cause) {
      if (!currentSession()) {
        return;
      }
      if (cause instanceof UnconfirmedEditError) {
        setUncertain(true);
        setError(cause.message);
      } else if (cause instanceof ApiError) {
        const code = zErrorResponse.pick({ code: true }).safeParse(cause.body);
        if (code.success && code.data.code === 'INVALID_GATHERING_PHOTO_UPLOAD') {
          upload.clearUploaded();
        }
        if (code.success && code.data.code === 'GATHERING_POST_FUTURE_WEEK') {
          void client.invalidateQueries({
            queryKey: read1InfiniteQueryKey({ path: { gatheringId } }),
          });
          setError('선택한 주차를 다시 확인해 주세요.');
        } else if (cause.status === 403 || cause.status === 409) {
          setUncertain(true);
          setError('현재 인증 글을 수정할 수 없어요.');
        } else if (cause.status === 404) {
          setUncertain(true);
          setError('인증 글을 찾을 수 없어요.');
        } else if (cause.status < 500) {
          setError('수정 내용을 확인한 뒤 다시 시도해 주세요.');
        } else {
          setUncertain(true);
          setError('수정 결과를 확인하지 못했어요. 이전 화면에서 확인해 주세요.');
        }
      } else if (cause instanceof Error) {
        setError(cause.message);
      } else {
        setUncertain(true);
        setError('수정 결과를 확인하지 못했어요. 이전 화면에서 확인해 주세요.');
      }
    } finally {
      attempt.current = null;
    }
  }
  return (
    <StudyCertEditPage
      post={{
        ...post,
        photos: post.photos.map((photo, index) => ({
          ...photo,
          reference: detail.photoReferences[index],
        })),
      }}
      weeks={(first?.weeks ?? []).map(({ week }) => ({
        id: String(week),
        weekLabel: `${week}주차`,
      }))}
      requirements={{ minPhotos: 1, bodyRequired: false }}
      onCancel={onBack}
      onSubmit={(submission) => void submit(submission)}
      pending={mutation.isPending}
      blocked={uncertain}
      error={error}
    />
  );
}
