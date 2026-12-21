/** 개별 댓글과 허용된 관리 동작을 표시합니다. */
import { AlertDialog, Avatar, HStack, Portal, ResponsivePair, VStack } from '@seed-design/react';
import { ActionButton, Text } from '@yapp-plus/ui';
import type { MoimPostComment } from './post-comments';
import * as styles from './post-reactions.css';

type Props = {
  comment: MoimPostComment;
  highlighted: boolean;
  editDisabled: boolean;
  onStartEdit?: (id: string) => void;
  onDeleteComment?: (id: string) => void;
};

function revealComment(element: HTMLElement | null) {
  element?.scrollIntoView({ block: 'nearest' });
}

/** 본인 댓글에만 허용된 동작을 표시하고, 삭제 처리기가 있을 때만 확인창을 연결합니다. */
export function MoimPostCommentItem({
  comment,
  highlighted,
  editDisabled,
  onStartEdit,
  onDeleteComment,
}: Props) {
  const canEdit = comment.isMine && comment.canEdit;
  const canDelete = comment.isMine && comment.canDelete;
  const deleteButton = canDelete && (
    <button
      type="button"
      className={styles.commentAction}
      disabled={!onDeleteComment}
      aria-label={`${comment.author.name} ${comment.body} 댓글 삭제`}
    >
      삭제
    </button>
  );
  return (
    <HStack
      as="li"
      ref={highlighted ? revealComment : undefined}
      className={styles.comment}
      gap="x2_5"
      px="x4"
      py="x2"
      bg={highlighted ? 'bg.brandWeak' : undefined}
    >
      <Avatar.Root size="36" className={styles.avatar}>
        <Avatar.Image src={comment.author.profileImageSrc} alt="" />
        <Avatar.Fallback>{comment.author.name.slice(0, 1)}</Avatar.Fallback>
      </Avatar.Root>
      <VStack flexGrow={1} minWidth="0" gap="x0_5">
        <HStack justify="space-between" gap="x2">
          <Text textStyle="t3Bold">{comment.author.name}</Text>
          <Text textStyle="t2Regular" color="fg.neutralSubtle">
            {comment.createdAtLabel}
          </Text>
        </HStack>
        <Text as="p" textStyle="t4Regular" className={styles.body}>
          {comment.body}
          {comment.edited && (
            <Text as="span" textStyle="t2Regular" color="fg.neutralSubtle">
              {' (수정됨)'}
            </Text>
          )}
        </Text>
        {(canEdit || canDelete) && (
          <HStack gap="x2">
            {canEdit && (
              <button
                type="button"
                className={styles.commentAction}
                disabled={editDisabled || !onStartEdit}
                aria-label={`${comment.author.name} ${comment.body} 댓글 수정`}
                onClick={() => {
                  if (canEdit && !editDisabled) {
                    onStartEdit?.(comment.id);
                  }
                }}
              >
                수정
              </button>
            )}
            {!onDeleteComment && deleteButton}
            {canDelete && onDeleteComment && (
              <AlertDialog.Root>
                <AlertDialog.Trigger asChild>{deleteButton}</AlertDialog.Trigger>
                <Portal>
                  <AlertDialog.Positioner className={styles.dialogPositioner}>
                    <AlertDialog.Backdrop />
                    <AlertDialog.Content className={styles.dialogContent}>
                      <AlertDialog.Header>
                        <AlertDialog.Title>댓글을 삭제할까요?</AlertDialog.Title>
                        <AlertDialog.Description>
                          삭제한 댓글은 되돌릴 수 없어요.
                        </AlertDialog.Description>
                      </AlertDialog.Header>
                      <AlertDialog.Footer>
                        <ResponsivePair gap="x2">
                          <AlertDialog.Action asChild>
                            <ActionButton type="button" variant="neutralWeak" size="medium">
                              취소
                            </ActionButton>
                          </AlertDialog.Action>
                          <AlertDialog.Action asChild>
                            <ActionButton
                              type="button"
                              variant="criticalSolid"
                              size="medium"
                              onClick={() => {
                                if (canDelete) {
                                  onDeleteComment(comment.id);
                                }
                              }}
                            >
                              삭제
                            </ActionButton>
                          </AlertDialog.Action>
                        </ResponsivePair>
                      </AlertDialog.Footer>
                    </AlertDialog.Content>
                  </AlertDialog.Positioner>
                </Portal>
              </AlertDialog.Root>
            )}
          </HStack>
        )}
      </VStack>
    </HStack>
  );
}
