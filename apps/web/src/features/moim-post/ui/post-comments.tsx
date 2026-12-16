/** 게시물 상세의 댓글을 제공된 순서로 표시합니다. */
import { VStack } from '@seed-design/react';
import { Text } from '@yapp-plus/ui';
import type { MoimPostData } from './moim-post';
import * as styles from './post-reactions.css';
import { MoimPostCommentItem } from './post-comment-item';

/** 작성자·시각은 표시용 값이며 본인 여부는 상위에서 지정합니다. */
export type MoimPostComment = {
  id: string;
  postId: string;
  author: MoimPostData['author'];
  createdAtLabel: string;
  body: string;
  isMine: boolean;
  canEdit: boolean;
  canDelete: boolean;
};

/** 현재 게시물의 전체 댓글과 등록 안내 중인 댓글 ID를 받습니다. */
export type MoimPostCommentsProps = {
  comments: readonly MoimPostComment[];
  highlightedCommentId?: string;
  editingCommentId?: string;
  onStartEdit: (commentId: string) => void;
  onDeleteComment: (commentId: string) => void;
};

/** 제목과 빈 상태는 같은 댓글 목록을 기준으로 표시합니다. */
export function MoimPostComments({
  comments,
  highlightedCommentId,
  editingCommentId,
  onStartEdit,
  onDeleteComment,
}: MoimPostCommentsProps) {
  return (
    <VStack
      as="section"
      aria-label="댓글"
      flexGrow={1}
      gap="x4"
      pt="x5"
      pb="x6"
      bg="bg.layerDefault"
      className={styles.section}
    >
      <Text as="h2" textStyle="t5Bold" className={styles.inset}>
        댓글 {comments.length}
      </Text>
      {comments.length === 0 ? (
        <Text as="p" textStyle="t4Regular" color="fg.neutralSubtle" className={styles.inset}>
          아직 댓글이 없어요.
        </Text>
      ) : (
        <VStack as="ul" className={styles.list}>
          {comments.map((comment) => (
            <MoimPostCommentItem
              key={comment.id}
              comment={comment}
              highlighted={comment.id === highlightedCommentId || comment.id === editingCommentId}
              editDisabled={editingCommentId !== undefined && editingCommentId !== comment.id}
              onStartEdit={onStartEdit}
              onDeleteComment={onDeleteComment}
            />
          ))}
        </VStack>
      )}
    </VStack>
  );
}
