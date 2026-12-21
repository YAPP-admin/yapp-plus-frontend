/** 댓글 초안과 전송 가능 여부를 관리하고, 실제 목록 변경은 상위에 맡깁니다. */
import { useCallback, useState } from 'react';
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
  edit?: {
    comment: MoimPostComment;
    onEditComment: (input: { commentId: string; body: string }) => void;
    onCancel: () => void;
  };
};

/** 게시물 전환 시 postId를 key로 사용해 이전 초안을 폐기합니다. */
export function MoimPostCommentInput({
  postId,
  canComment,
  onCreateComment,
  edit,
}: MoimPostCommentInputProps) {
  const [value, setValue] = useState('');
  if (edit) {
    return (
      <CommentForm
        key={edit.comment.id}
        initialValue={edit.comment.body}
        enabled={edit.comment.isMine && edit.comment.canEdit}
        editing
        onCancel={edit.onCancel}
        onSubmit={(body) => edit.onEditComment({ commentId: edit.comment.id, body })}
      />
    );
  }
  return (
    <CommentForm
      value={value}
      onValueChange={setValue}
      enabled={canComment}
      onSubmit={(body) => {
        onCreateComment({ postId, body });
        setValue('');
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
}: {
  initialValue?: string;
  value?: string;
  onValueChange?: (value: string) => void;
  enabled: boolean;
  editing?: boolean;
  onCancel?: () => void;
  onSubmit: (body: string) => void;
}) {
  const [draft, setDraft] = useState(initialValue);
  const { inputRef, multiline } = useCommentInputMultiline();
  const setInputRef = useCallback(
    (element: HTMLTextAreaElement | null) => {
      inputRef.current = element;
      if (element && editing) {
        element.focus();
        element.setSelectionRange(element.value.length, element.value.length);
      }
    },
    [editing, inputRef],
  );

  const value = controlledValue ?? draft;
  const body = value.trim();
  const canSubmit = enabled && body.length > 0;
  return (
    <div>
      {editing && (
        <div className={styles.editHeader}>
          <span>댓글을 수정하고 있어요</span>
          <button type="button" className={styles.editCancel} onClick={onCancel}>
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
          disabled={!enabled}
          data-multiline={multiline || undefined}
          value={value}
          onValueChange={(next) =>
            onValueChange ? onValueChange(next.value) : setDraft(next.value)
          }
          className={styles.field}
        >
          <TextFieldTextarea
            asChild
            ref={setInputRef}
            aria-label={editing ? '댓글 수정' : '댓글 작성'}
            placeholder="댓글을 남겨 주세요"
            className={styles.input}
          >
            <textarea rows={1} />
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
