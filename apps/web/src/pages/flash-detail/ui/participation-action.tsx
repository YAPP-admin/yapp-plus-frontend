/** 번개 상세에서 현재 허용된 참여 또는 취소 동작을 확인한 뒤 상위에 전달합니다. */
import { useState } from 'react';
import { AlertDialog, Portal, ResponsivePair } from '@seed-design/react';
import { ActionButton } from '@yapp-plus/ui';
import * as styles from './flash-detail-page.css';

type ParticipationActionProps = {
  isParticipating: boolean;
  onConfirm: () => void;
};

/** 대상이나 권한이 바뀌면 페이지에서 이 컴포넌트를 제거해 진행 중인 확인을 폐기합니다. */
export function ParticipationAction({ isParticipating, onConfirm }: ParticipationActionProps) {
  // 닫힘 애니메이션이 끝나기 전에 명단이 갱신되어도 확인 문구는 그대로 둡니다.
  const [confirmation, setConfirmation] = useState({
    isOpen: false,
    isCancellation: isParticipating,
  });
  const isOpen = confirmation.isOpen && confirmation.isCancellation === isParticipating;

  function close() {
    setConfirmation({ ...confirmation, isOpen: false });
  }

  if (confirmation.isOpen && !isOpen) {
    close();
  }

  return (
    <AlertDialog.Root
      open={isOpen}
      onOpenChange={(next) => {
        if (next) {
          setConfirmation({ isOpen: true, isCancellation: isParticipating });
        } else {
          close();
        }
      }}
    >
      <AlertDialog.Trigger asChild>
        <ActionButton
          type="button"
          size="large"
          variant={isParticipating ? 'neutralWeak' : 'brandSolid'}
        >
          {isParticipating ? '참여 취소하기' : '참여하기'}
        </ActionButton>
      </AlertDialog.Trigger>
      <Portal>
        <AlertDialog.Positioner className={styles.dialogPositioner}>
          <AlertDialog.Backdrop />
          <AlertDialog.Content>
            <AlertDialog.Header>
              <AlertDialog.Title>
                {confirmation.isCancellation ? '참여를 취소할까요?' : '번개에 참여할까요?'}
              </AlertDialog.Title>
              {confirmation.isCancellation && (
                <AlertDialog.Description className={styles.description}>
                  모집 마감 전까지 다시 참여할 수 있어요.
                </AlertDialog.Description>
              )}
            </AlertDialog.Header>
            <AlertDialog.Footer>
              <ResponsivePair gap="x2">
                <AlertDialog.Action asChild>
                  <ActionButton type="button" variant="neutralWeak" size="medium">
                    {confirmation.isCancellation ? '닫기' : '취소'}
                  </ActionButton>
                </AlertDialog.Action>
                <ActionButton
                  type="button"
                  variant="neutralSolid"
                  size="medium"
                  disabled={!isOpen}
                  onClick={() => {
                    close();
                    onConfirm();
                  }}
                >
                  {confirmation.isCancellation ? '취소하기' : '참여하기'}
                </ActionButton>
              </ResponsivePair>
            </AlertDialog.Footer>
          </AlertDialog.Content>
        </AlertDialog.Positioner>
      </Portal>
    </AlertDialog.Root>
  );
}
