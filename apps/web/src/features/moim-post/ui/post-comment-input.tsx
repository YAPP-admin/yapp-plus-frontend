/** 댓글 초안과 전송 가능 여부를 관리하고, 실제 목록 변경은 상위에 맡깁니다. */
import { PullToRefresh } from '@seed-design/react';
import { useLayoutEffect, useState } from 'react';
import { ActionButton, Icon, TextField, TextFieldTextarea } from '@yapp-plus/ui';
import { useCommentInputMultiline } from './use-comment-input-multiline';
import send from './send.svg';
import sendDisabled from './send-disabled.svg';
import * as styles from './post-reactions.css';
import type { MoimPostComment } from './post-comments';

/** 허용된 경우 앞뒤 공백을 제거한 본문과 게시물 ID를 동기적으로 전달합니다. */
export type MoimPostCommentInputProps = {
  postId: string;
  canComment: boolean;
  onCreateComment: (input: { postId: string; body: string }) => void;

  /** 지정하면 상위가 초안과 성공 후 초기화를 소유합니다. */
  draft?: { value: string; onChange: (value: string) => void };

  /** 등록·수정 요청 중 입력과 제출, 수정 취소를 잠급니다. */
  submitting?: boolean;
  maxGraphemeCount?: number;
  edit?: {
    comment: MoimPostComment;

    /** 상위가 초안을 관리하면 사진 재조회로 입력창이 다시 열려도 편집 내용을 복원합니다. */
    draft?: { value: string; onChange: (value: string) => void };
    onEditComment: (input: { commentId: string; body: string }) => void;
    onCancel: () => void;
  };
};

/** 게시물 전환 시 postId를 key로 사용해 이전 초안을 폐기합니다. */
export function MoimPostCommentInput({
  postId,
  canComment,
  onCreateComment,
  draft,
  submitting = false,
  maxGraphemeCount,
  edit,
}: MoimPostCommentInputProps) {
  const [value, setValue] = useState('');

  if (edit) {
    return (
      <CommentForm
        key={edit.comment.id}
        initialValue={edit.comment.body}
        value={edit.draft?.value}
        onValueChange={edit.draft?.onChange}
        enabled={edit.comment.isMine && edit.comment.canEdit && !submitting}
        maxGraphemeCount={maxGraphemeCount}
        editing
        onCancel={submitting ? undefined : edit.onCancel}
        onSubmit={(body) => edit.onEditComment({ commentId: edit.comment.id, body })}
      />
    );
  }

  return (
    <CommentForm
      value={draft?.value ?? value}
      onValueChange={draft?.onChange ?? setValue}
      enabled={canComment && !submitting}
      maxGraphemeCount={maxGraphemeCount}
      onSubmit={(body) => {
        onCreateComment({ postId, body });

        if (!draft) {
          setValue('');
        }
      }}
    />
  );
}

function CommentForm({
  initialValue = '',
  value: controlledValue,
  onValueChange,
  enabled,
  editing = false,
  onCancel,
  onSubmit,
  maxGraphemeCount,
}: {
  initialValue?: string;
  value?: string;
  onValueChange?: (value: string) => void;
  enabled: boolean;
  editing?: boolean;
  onCancel?: () => void;
  onSubmit: (body: string) => void;
  maxGraphemeCount?: number;
}) {
  const [draft, setDraft] = useState(initialValue);
  const { inputRef, multiline } = useCommentInputMultiline();

  // 입력 중 ref가 다시 연결돼도 사용자가 옮긴 포커스와 커서 위치를 유지합니다.
  useLayoutEffect(() => {
    const input = inputRef.current;

    if (editing && input) {
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    }
  }, [editing, inputRef]);

  const value = controlledValue ?? draft;
  const body = value.trim();
  const canSubmit = enabled && body.length > 0;

  return (
    <div>
      {editing && (
        <div className={styles.editHeader}>
          <span>댓글을 수정하고 있어요</span>
          <button
            type="button"
            className={styles.editCancel}
            disabled={!onCancel}
            onClick={onCancel}
          >
            취소
          </button>
        </div>
      )}
      <form
        aria-label={editing ? '댓글 수정' : '댓글 등록'}
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();

          if (!canSubmit) {
            return;
          }
          onSubmit(body);
        }}
      >
        <TextField
          maxGraphemeCount={maxGraphemeCount}
          hideCharacterCount
          disabled={!enabled}
          data-multiline={multiline || undefined}
          value={value}
          onValueChange={(next) => {
            const nextValue = maxGraphemeCount === undefined ? next.value : next.slicedValue;

            if (onValueChange) {
              onValueChange(nextValue);
            } else {
              setDraft(nextValue);
            }
          }}
          className={styles.field}
        >
          <TextFieldTextarea
            asChild
            ref={inputRef}
            aria-label={editing ? '댓글 수정' : '댓글 작성'}
            placeholder="댓글을 남겨 주세요"
            className={styles.input}
          >
            <textarea rows={1} {...PullToRefresh.preventPull} />
          </TextFieldTextarea>
        </TextField>
        <ActionButton
          type="submit"
          layout="iconOnly"
          variant="ghost"
          aria-label={editing ? '댓글 수정 완료' : '댓글 등록'}
          disabled={!canSubmit}
          className={styles.send}
        >
          <Icon size="x12" svg={<img src={canSubmit ? send : sendDisabled} alt="" />} />
        </ActionButton>
      </form>
    </div>
  );
}
