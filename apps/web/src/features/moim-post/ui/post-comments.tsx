/** 게시물 상세의 댓글을 제공된 순서로 표시합니다. */
import { Avatar, HStack, VStack } from '@seed-design/react';
import { Text } from '@yapp-plus/ui';
import type { MoimPostData } from './moim-post';
import * as styles from './post-reactions.css';

/** 작성자·시각은 표시용 값이며 본인 여부는 상위에서 지정합니다. */
export type MoimPostComment = {
  id: string;
  postId: string;
  author: MoimPostData['author'];
  createdAtLabel: string;
  body: string;
  isMine: boolean;
};

/** 현재 게시물의 전체 댓글과 등록 안내 중인 댓글 ID를 받습니다. */
export type MoimPostCommentsProps = {
  comments: readonly MoimPostComment[];
  highlightedCommentId?: string;
};

function revealNewComment(element: HTMLElement | null) {
  element?.scrollIntoView({ block: 'nearest' });
}

/** 제목과 빈 상태는 같은 댓글 목록을 기준으로 표시합니다. */
export function MoimPostComments({ comments, highlightedCommentId }: MoimPostCommentsProps) {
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
          {comments.map(({ id, author, createdAtLabel, body }) => (
            <HStack
              as="li"
              key={id}
              ref={id === highlightedCommentId ? revealNewComment : undefined}
              className={styles.comment}
              gap="x2_5"
              px="x4"
              py="x2"
              bg={id === highlightedCommentId ? 'bg.brandWeak' : undefined}
            >
              <Avatar.Root size="36" className={styles.avatar}>
                <Avatar.Image src={author.profileImageSrc} alt="" />
                <Avatar.Fallback>{author.name.slice(0, 1)}</Avatar.Fallback>
              </Avatar.Root>
              <VStack flexGrow={1} minWidth="0" gap="x0_5">
                <HStack justify="space-between" gap="x2">
                  <Text textStyle="t3Bold">{author.name}</Text>
                  <Text textStyle="t2Regular" color="fg.neutralSubtle">
                    {createdAtLabel}
                  </Text>
                </HStack>
                <Text as="p" textStyle="t4Regular" className={styles.body}>
                  {body}
                </Text>
              </VStack>
            </HStack>
          ))}
        </VStack>
      )}
    </VStack>
  );
}
