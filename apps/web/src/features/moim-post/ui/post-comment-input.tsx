/** 댓글 초안과 전송 가능 여부를 관리하고, 실제 목록 변경은 상위에 맡깁니다. */
import { useState } from 'react';
import { ActionButton, Icon, TextField, TextFieldTextarea } from '@yapp-plus/ui';
import send from './send.svg';
import sendDisabled from './send-disabled.svg';
import * as styles from './post-reactions.css';

// SEED의 현재 textarea 타입이 rows를 제공하지 않아 초기 표시 줄 수를 DOM 속성으로 지정합니다.
function setInitialRows(element: HTMLTextAreaElement | null) {
  if (element) {
    element.rows = 1;
  }
}

/** 허용된 경우 앞뒤 공백을 제거한 본문과 게시물 ID를 동기적으로 전달합니다. */
export type MoimPostCommentInputProps = {
  postId: string;
  canComment: boolean;
  onCreateComment: (input: { postId: string; body: string }) => void;
};

/** 게시물 전환 시 postId를 key로 사용해 이전 초안을 폐기합니다. */
export function MoimPostCommentInput({
  postId,
  canComment,
  onCreateComment,
}: MoimPostCommentInputProps) {
  const [value, setValue] = useState('');
  const body = value.trim();
  const canSubmit = canComment && body.length > 0;
  return (
    <form
      aria-label="댓글 등록"
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault();
        if (!canSubmit) {
          return;
        }
        onCreateComment({ postId, body });
        setValue('');
      }}
    >
      <TextField
        disabled={!canComment}
        value={value}
        onValueChange={(next) => setValue(next.value)}
        className={styles.field}
      >
        <TextFieldTextarea
          ref={setInitialRows}
          aria-label="댓글 작성"
          placeholder="댓글을 남겨 주세요"
          className={styles.input}
        />
      </TextField>
      <ActionButton
        type="submit"
        layout="iconOnly"
        variant="ghost"
        aria-label="댓글 등록"
        disabled={!canSubmit}
        className={styles.send}
      >
        <Icon size="x10" svg={<img src={canSubmit ? send : sendDisabled} alt="" />} />
      </ActionButton>
    </form>
  );
}
