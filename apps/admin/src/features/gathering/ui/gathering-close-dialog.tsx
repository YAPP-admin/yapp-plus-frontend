/** 소모임을 종료하거나 삭제하기 전에 결과를 확인받는 창입니다. */
import { useState } from 'react';
import { AlertDialog, Portal, ResponsivePair, Text } from '@seed-design/react';
import { ApiError } from '@yapp-plus/api';
import { ActionButton } from '@yapp-plus/ui';
import { useGatheringMutations } from '../model/gathering-mutations';

/** 인증 기록이 있으면 종료만, 없으면 삭제만 할 수 있습니다. */
export type GatheringCloseAction = 'end' | 'delete';

const COPY = {
  end: {
    label: '종료',
    description:
      '인증 기록이 있어 삭제할 수 없고 종료만 할 수 있어요. 종료하면 앱에서 새 인증을 올릴 수 없고 기록은 남아요. 종료한 뒤에는 되돌릴 수 없어요.',
  },
  delete: {
    label: '삭제',
    description: '인증 기록이 없어 삭제할 수 있어요. 삭제한 뒤에는 되돌릴 수 없어요.',
  },
} as const satisfies Record<GatheringCloseAction, { label: string; description: string }>;

type Props = {
  gathering: { id: number; title: string };
  initialAction: GatheringCloseAction;
  onClose: () => void;

  /** 삭제할 수 없어 종료로 바뀔 수 있으므로 실제로 끝낸 동작을 전달합니다. */
  onDone: (action: GatheringCloseAction) => void;

  /** 다른 운영진이 먼저 삭제한 경우입니다. */
  onMissing: () => void;
};

export function GatheringCloseDialog({
  gathering,
  initialAction,
  onClose,
  onDone,
  onMissing,
}: Props) {
  const { end, remove } = useGatheringMutations();
  const [action, setAction] = useState(initialAction);
  const [failureMessage, setFailureMessage] = useState<string>();
  const { label, description } = COPY[action];
  const isPending = end.isPending || remove.isPending;

  function submit() {
    if (isPending) {
      return;
    }

    setFailureMessage(undefined);
    (action === 'end' ? end : remove).mutate(
      { path: { gatheringId: gathering.id } },
      {
        onSuccess: () => onDone(action),
        onError: (error) => {
          const status = error instanceof ApiError ? error.status : undefined;

          if (status === 404) {
            onMissing();

            return;
          }

          // 회원이 지운 인증 글은 화면에 보이지 않지만 서버는 인증 기록으로 셉니다.
          if (status === 409 && action === 'delete') {
            setAction('end');
            setFailureMessage('지워진 인증 글이 있어 삭제할 수 없어요. 대신 종료할 수 있어요.');

            return;
          }

          setFailureMessage(getFailureMessage(status, label));
        },
      },
    );
  }

  return (
    <AlertDialog.Root
      role="alertdialog"
      open
      onOpenChange={(open) => {
        if (!open && !isPending) {
          onClose();
        }
      }}
      closeOnInteractOutside={false}
      closeOnEscape={!isPending}
    >
      <Portal>
        <AlertDialog.Backdrop />
        <AlertDialog.Positioner>
          <AlertDialog.Content>
            <AlertDialog.Header>
              <AlertDialog.Title>소모임을 {label}할까요?</AlertDialog.Title>
              <AlertDialog.Description>
                “{gathering.title}”에 {description}
              </AlertDialog.Description>
            </AlertDialog.Header>
            {failureMessage && (
              <Text as="p" role="alert" color="fg.criticalContrast">
                {failureMessage}
              </Text>
            )}
            <AlertDialog.Footer>
              <ResponsivePair gap="x2">
                <AlertDialog.Action asChild>
                  <ActionButton variant="neutralWeak" disabled={isPending}>
                    취소
                  </ActionButton>
                </AlertDialog.Action>
                <ActionButton
                  variant="criticalSolid"
                  disabled={isPending}
                  loading={isPending}
                  onClick={submit}
                >
                  {label}
                </ActionButton>
              </ResponsivePair>
            </AlertDialog.Footer>
          </AlertDialog.Content>
        </AlertDialog.Positioner>
      </Portal>
    </AlertDialog.Root>
  );
}

function getFailureMessage(status: number | undefined, label: string) {
  if (status === 401) {
    return '로그인이 만료되었어요. 다시 로그인해 주세요.';
  }

  if (status === 409) {
    return '활동 중인 소모임만 종료할 수 있어요. 새로고침해 상태를 확인해 주세요.';
  }

  return `소모임을 ${label}하지 못했어요. 다시 시도해 주세요.`;
}
