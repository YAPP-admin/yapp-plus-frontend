/** 게시물의 반응 슬롯에 좋아요 토글과 읽기 전용 댓글 수를 표시합니다. */
import { HStack, VisuallyHidden } from '@seed-design/react';
import { ActionButton, Text } from '@yapp-plus/ui';
import * as post from './moim-post.css';
import * as styles from './post-reactions.css';

/** 선택 여부와 개수는 상위에서 함께 갱신하며 열람 여부와 별도로 좋아요를 허용합니다. */
export type MoimPostReactionsProps = {
  postId: string;
  liked: boolean;
  likeCount: number;
  commentCount: number;
  canLike: boolean;
  onToggleLike: (postId: string) => void;
};

/** 허용된 좋아요 변경 의도만 대상 게시물 ID로 전달합니다. */
export function MoimPostReactions({
  postId,
  liked,
  likeCount,
  commentCount,
  canLike,
  onToggleLike,
}: MoimPostReactionsProps) {
  return (
    <HStack gap="x3" color="fg.neutralSubtle">
      <HStack gap="x1" align="center" className={liked ? styles.liked : undefined}>
        <ActionButton
          type="button"
          variant="ghost"
          size="xsmall"
          className={styles.like}
          aria-label={`좋아요 ${likeCount}`}
          aria-pressed={liked}
          disabled={!canLike}
          onClick={() => {
            if (canLike) {
              onToggleLike(postId);
            }
          }}
        >
          <span aria-hidden="true" className={liked ? styles.selected : post.likes} />
        </ActionButton>
        <Text textStyle="t3Regular" aria-hidden="true">
          {likeCount}
        </Text>
      </HStack>
      <Text textStyle="t3Regular" className={post.comments}>
        <VisuallyHidden>댓글 </VisuallyHidden>
        {commentCount}
      </Text>
    </HStack>
  );
}
