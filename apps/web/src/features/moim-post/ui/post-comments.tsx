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
  edited?: boolean;
  body: string;
  isMine: boolean;
  canEdit: boolean;
  canDelete: boolean;
};

/** 관리 콜백을 생략하면 권한이 있는 버튼만 비활성 상태로 표시합니다. */
export type MoimPostCommentsProps = {
  comments: readonly MoimPostComment[];
  /** 페이지를 나눠 조회할 때 게시물 상세의 전체 댓글 수를 전달합니다. */
  totalCount?: number;
  highlightedCommentId?: string;
  editingCommentId?: string;
  onStartEdit?: (commentId: string) => void;
  onDeleteComment?: (commentId: string) => void;
};

/** 전체 수가 없는 검수 화면에서는 전달받은 목록 길이를 표시합니다. */
export function MoimPostComments({
  comments,
  totalCount = comments.length,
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
        댓글 {totalCount}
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
