/** 게시물 종류별 문구와 삭제 결과 처리는 호출 화면에 맡기고 최종 확인을 받습니다. */
import { AlertDialog, Portal, ResponsivePair } from '@seed-design/react';
import { ActionButton } from '@yapp-plus/ui';
import * as styles from './post-reactions.css';

/** 허용된 게시물의 ID만 전달하며 취소와 삭제 확정은 서로 다른 경로로 통지합니다. */
export type MoimPostDeleteDialogProps = {
  postId: string;
  title: string;
  open: boolean;
  onDeletePost: (postId: string) => void;
  onCancel: () => void;
};

/** 삭제를 확정하면 상위에서 대상과 확인창을 함께 정리합니다. */
export function MoimPostDeleteDialog({
  postId,
  title,
  open,
  onDeletePost,
  onCancel,
}: MoimPostDeleteDialogProps) {
  return (
    <AlertDialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          onCancel();
        }
      }}
    >
      <Portal>
        <AlertDialog.Positioner className={styles.dialogPositioner}>
          <AlertDialog.Backdrop />
          <AlertDialog.Content>
            <AlertDialog.Header>
              <AlertDialog.Title>{title}</AlertDialog.Title>
              <AlertDialog.Description>삭제한 게시물은 되돌릴 수 없어요.</AlertDialog.Description>
            </AlertDialog.Header>
            <AlertDialog.Footer>
              <ResponsivePair gap="x2">
                <AlertDialog.Action asChild>
                  <ActionButton type="button" variant="neutralWeak" size="medium">
                    취소
                  </ActionButton>
                </AlertDialog.Action>
                <ActionButton
                  type="button"
                  variant="criticalSolid"
                  size="medium"
                  disabled={!open}
                  onClick={() => onDeletePost(postId)}
                >
                  삭제
                </ActionButton>
              </ResponsivePair>
            </AlertDialog.Footer>
          </AlertDialog.Content>
        </AlertDialog.Positioner>
      </Portal>
    </AlertDialog.Root>
  );
}
