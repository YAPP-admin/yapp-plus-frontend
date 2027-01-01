/** 목록과 상세의 삭제 요청과 서버 결과 재확인을 한 곳에서 처리합니다. */
import { Suspense } from 'react';
import { useMutation, useSuspenseQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@yapp-plus/api';
import {
  delete1Mutation,
  delete1MutationKey,
  read2InfiniteQueryKey,
  readInfiniteQueryKey,
  readPostOptions,
  readPostQueryKey,
} from '@yapp-plus/api/generated';
import { ActionButton, Snackbar, useSnackbarAdapter } from '@yapp-plus/ui';
import { useNativeAuthSession } from '@/features/auth';
import { LocalErrorBoundary } from '@/shared/ui/local-error-boundary';

/** 권한이 확인된 글의 최종 확정에 연결합니다. 글이 사라진 경우에만 상세를 닫습니다. */
export function useStudyCertDelete(gatheringId: string, onRemoved?: () => void) {
  const client = useQueryClient();
  const { apiOptions } = useNativeAuthSession();
  const snackbar = useSnackbarAdapter();
  const activityKey = read2InfiniteQueryKey({ path: { gatheringId } });
  function notify(message: string) {
    snackbar.create({
      render: () => <Snackbar message={message} actionLabel="확인" onAction={snackbar.dismiss} />,
    });
  }

  function removePost(postId: string, message: string) {
    const path = { gatheringId, postId };
    [readPostQueryKey({ path }), readInfiniteQueryKey({ path })].forEach((queryKey) => {
      void client.cancelQueries({ queryKey });
      client.removeQueries({ queryKey });
    });

    // 삭제 성공 이후에도 목록과 주차 상태는 서버의 재조회 결과로만 표시합니다.
    void client.resetQueries({ queryKey: activityKey });
    notify(message);
    onRemoved?.();
  }

  const mutation = useMutation({
    ...delete1Mutation(apiOptions),
    onSuccess: (_, { path }) => removePost(path.postId, '인증 게시물을 삭제했어요'),
    onError: async (error, { path }) => {
      const status = error instanceof ApiError ? error.status : undefined;

      if (status === 401) {
        return;
      }

      if (status === 404) {
        removePost(path.postId, '이미 삭제된 인증 게시물이에요.');
      } else if (status === 403 || status === 409) {
        notify(
          status === 403
            ? '인증 게시물을 삭제할 권한이 없어요.'
            : '활동 중인 소모임에서만 삭제할 수 있어요.',
        );
        void client.invalidateQueries({ queryKey: readPostQueryKey({ path }) });
        await client.invalidateQueries({ queryKey: activityKey });
      } else if (status === 400) {
        notify('삭제할 인증 게시물을 확인해 주세요.');
      } else {
        const queryKey = readPostQueryKey({ path });
        await client.cancelQueries({ queryKey });
        client.removeQueries({ queryKey });
      }
    },
  });

  const status = mutation.error instanceof ApiError ? mutation.error.status : undefined;
  const unverifiedPostId =
    mutation.isError && ![400, 401, 403, 404, 409].includes(status ?? 0)
      ? mutation.variables?.path.postId
      : undefined;

  return {
    deletingPostId: mutation.isPending ? mutation.variables.path.postId : undefined,
    onDeletePost: unverifiedPostId
      ? undefined
      : (postId: string) => {
          if (client.isMutating({ mutationKey: delete1MutationKey() })) {
            return;
          }
          mutation.mutate({ path: { gatheringId, postId } });
        },
    recovery: unverifiedPostId && (
      <LocalErrorBoundary
        resetKeys={[gatheringId, unverifiedPostId]}
        fallbackRender={({ error, resetErrorBoundary }) =>
          error instanceof ApiError && error.status === 404 ? (
            <ActionButton
              type="button"
              variant="neutralWeak"
              onClick={() => {
                mutation.reset();
                removePost(unverifiedPostId, '이미 삭제된 인증 게시물이에요.');
              }}
            >
              삭제된 글 확인
            </ActionButton>
          ) : (
            <ActionButton type="button" variant="neutralWeak" onClick={resetErrorBoundary}>
              삭제 결과 다시 확인
            </ActionButton>
          )
        }
      >
        <Suspense fallback={<output>삭제 결과를 확인하고 있어요.</output>}>
          <DeleteResultCheck
            gatheringId={gatheringId}
            postId={unverifiedPostId}
            onFound={() => {
              mutation.reset();
              notify('삭제하지 못했어요. 다시 시도해 주세요.');
              void client.invalidateQueries({ queryKey: activityKey });
            }}
          />
        </Suspense>
      </LocalErrorBoundary>
    ),
  };
}

function DeleteResultCheck({
  gatheringId,
  postId,
  onFound,
}: {
  gatheringId: string;
  postId: string;
  onFound: () => void;
}) {
  const { apiOptions } = useNativeAuthSession();
  useSuspenseQuery(readPostOptions({ ...apiOptions, path: { gatheringId, postId } }));

  return (
    <div>
      <output>인증 게시물이 남아 있어요. 삭제하지 못했어요.</output>
      <ActionButton type="button" variant="neutralWeak" onClick={onFound}>
        확인
      </ActionButton>
    </div>
  );
}
