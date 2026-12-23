/** 인증 상세의 댓글 목록과 입력창 사이에 초안, 요청 상태와 사용자 안내를 연결합니다. */
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { delete3MutationKey, edit1MutationKey } from '@yapp-plus/api/generated';
import { useNativeAuthSession } from '@/features/auth';
import type { MoimPostComment, MoimPostCommentInputProps } from '@/features/moim-post';
import { useSnackbarMessage } from '@/shared/ui/use-snackbar-message';
import { StudyCertCommentInput } from './study-cert-comment-input';
import { StudyCertComments, useStudyComments } from './study-cert-comments';
import { useStudyCommentDelete } from './use-study-comment-delete';
import { useStudyCommentEdit } from './use-study-comment-edit';
import { useStudyCommentSubmission } from './use-study-comment-submission';

type Props = {
  gatheringId: string;
  postId: string;
  totalCount: number;
  hidden: boolean;
  onHeightChange: (height: number) => void;
};

/** 사진 복구 중에는 화면만 숨겨 등록·수정 초안과 진행 중인 요청을 유지합니다. */
export function StudyCertCommentSection({
  gatheringId,
  postId,
  totalCount,
  hidden,
  onHeightChange,
}: Props) {
  const { apiOptions } = useNativeAuthSession();
  const notify = useSnackbarMessage();
  const client = useQueryClient();
  const commentSubmission = useStudyCommentSubmission(gatheringId, postId);
  const commentList = useStudyComments(gatheringId, postId);
  const editComment = useStudyCommentEdit(gatheringId, postId);
  const deleteComment = useStudyCommentDelete(gatheringId, postId);
  const [editing, setEditing] = useState<{ comment: MoimPostComment; draft: string }>();
  const isPending =
    editComment.isPending || deleteComment.isPending || commentSubmission.submitting;

  // 같은 렌더에서 연속 제출하면 isPending이 바뀌기 전에 두 번째 이벤트가 들어옵니다.
  function isCommentMutationPending() {
    return (
      isPending ||
      client.isMutating({ mutationKey: edit1MutationKey(apiOptions), exact: true }) > 0 ||
      client.isMutating({ mutationKey: delete3MutationKey(apiOptions), exact: true }) > 0
    );
  }

  const target = commentList.comments.find((comment) => comment.id === editing?.comment.id);
  const canEdit = !!target?.isMine && target.canEdit;
  const editor: MoimPostCommentInputProps['edit'] = editing && {
    comment: { ...editing.comment, canEdit },
    draft: { value: editing.draft, onChange: (draft) => setEditing({ ...editing, draft }) },
    onCancel: () => setEditing(undefined),
    onEditComment: ({ commentId, body }) => {
      if (!canEdit || target.id !== commentId || isCommentMutationPending()) {
        return;
      }
      editComment.mutate(
        { path: { gatheringId, postId, commentId }, body: { body } },
        {
          onSuccess: () => {
            setEditing(undefined);
            notify('댓글을 수정했어요');
          },
          onError: () => notify('댓글을 수정하지 못했어요'),
        },
      );
    },
  };

  function startCommentEdit(id: string) {
    const comment = commentList.comments.find((item) => item.id === id);

    if (!isPending && comment?.isMine && comment.canEdit) {
      setEditing({ comment, draft: comment.body });
    }
  }

  function removeComment(commentId: string) {
    const comment = commentList.comments.find((item) => item.id === commentId);

    if (isCommentMutationPending() || !comment?.isMine || !comment.canDelete) {
      return;
    }
    deleteComment.mutate(
      { path: { gatheringId, postId, commentId } },
      {
        onSuccess: () => notify('댓글을 삭제했어요'),
        onError: () => notify('댓글을 삭제하지 못했어요'),
      },
    );
  }

  if (hidden) {
    return null;
  }

  return (
    <>
      <StudyCertComments
        {...commentList}
        editingCommentId={editor?.comment.id}
        onStartEdit={isPending || editing ? undefined : startCommentEdit}
        onDeleteComment={isPending || editing ? undefined : removeComment}
        totalCount={totalCount}
        highlightedCommentId={editor ? undefined : commentSubmission.highlightedCommentId}
      />
      <StudyCertCommentInput
        edit={editor}
        postId={postId}
        draft={commentSubmission.draft}
        onDraftChange={commentSubmission.setDraft}
        closed={commentSubmission.closed}
        submitting={isPending}
        onSubmit={commentSubmission.submitComment}
        onHeightChange={onHeightChange}
      />
    </>
  );
}
