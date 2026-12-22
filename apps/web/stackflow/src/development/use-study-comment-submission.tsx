/** 개발 앱에서 댓글 초안과 제출 결과 안내를 관리합니다. */
import { useState } from 'react';
import { ApiError } from '@yapp-plus/api';
import { Snackbar, useSnackbarAdapter } from '@yapp-plus/ui';
import { useStudyCommentCreate } from './use-study-comment-create';

/** 게시물별 초안을 보존하며 등록 성공 시 비우고 실패를 안내합니다. */
export function useStudyCommentSubmission(gatheringId: string, postId: string) {
  const [draft, setDraft] = useState('');
  const snackbar = useSnackbarAdapter();
  const comment = useStudyCommentCreate(gatheringId, postId, showConfirmationError);

  function notify(message: string) {
    snackbar.dismiss();
    snackbar.create({
      render: () => <Snackbar message={message} actionLabel="확인" onAction={snackbar.dismiss} />,
    });
  }
  function showConfirmationError() {
    snackbar.dismiss();
    snackbar.create({
      render: () => (
        <Snackbar
          message="댓글 목록을 확인하지 못했어요"
          actionLabel="다시 확인"
          onAction={comment.confirmResult}
        />
      ),
    });
  }
  function submitComment(body: string) {
    comment.submit(body, {
      onSuccess: () => {
        setDraft('');
        notify('댓글을 업로드했어요');
      },
      onError: (error) => {
        if (error instanceof ApiError) {
          if (error.status === 401) {
            return;
          }
          if (error.status === 404) {
            notify('인증 글을 찾을 수 없어 댓글을 등록하지 못했어요');
            return;
          }
          if (error.status === 403) {
            notify('댓글을 작성할 권한이 없어요');
            return;
          }
          if (error.status === 409) {
            notify('종료된 소모임에는 댓글을 작성할 수 없어요');
            return;
          }
          if (error.status === 400 || error.status === 415) {
            notify('댓글 내용을 확인해 주세요');
            return;
          }
        }
        notify('댓글 등록을 확인하지 못했어요. 댓글 목록을 확인해 주세요.');
      },
    });
  }
  return {
    draft,
    setDraft,
    submitComment,
    closed: comment.closed,
    submitting: comment.submitting,
    highlightedCommentId: comment.highlighted,
  };
}
