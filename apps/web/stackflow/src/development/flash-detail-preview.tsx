/** 검수 명단을 상세에 표시하고 확정한 참여 변경을 목록과 공유합니다. */
import { SnackbarProvider } from '@yapp-plus/ui';
import { SNACKBAR_REGION_STYLE } from '@/shared/ui/snackbar-region';
import { useSnackbarMessage } from '@/shared/ui/use-snackbar-message';
import { FlashDetailPage } from '@/pages/flash-detail';
import { addFlashViewer, getFlashParticipation, type FlashData } from './moim-preview-scenarios';
import coverUrl from './moim-thumbnail.png';

type PreviewProps = {
  data: FlashData;
  onChange: (next: FlashData) => void;
};

const PREVIEW_CHAT = 'https://open.kakao.com/o/yappPreview';

/** 예시 전환과 초기화 시 상위 키로 마지막 동작을 폐기합니다. */
export function FlashDetailPreview(props: PreviewProps) {
  return (
    <SnackbarProvider regionStyle={SNACKBAR_REGION_STYLE}>
      <PreviewContent {...props} />
    </SnackbarProvider>
  );
}

function PreviewContent({ data, onChange }: PreviewProps) {
  const notify = useSnackbarMessage();
  const participation = getFlashParticipation(data);
  const closed = data.recruitment === 'closed';

  function join(flashId: string) {
    if (flashId !== data.id || !participation.canJoin) {
      return;
    }
    onChange({ ...data, participants: addFlashViewer(data.participants) });
    notify('번개에 참여했어요');
  }

  function cancelParticipation(flashId: string) {
    if (flashId !== data.id || !participation.canCancelParticipation) {
      return;
    }
    onChange({ ...data, participants: data.participants.filter((member) => !member.isMe) });
    notify('번개 참여를 취소했어요');
  }

  return (
    <section
      aria-label="번개 상세 검수"
      onClickCapture={(event) => {
        if (event.target instanceof Element && event.target.closest('a')?.href === PREVIEW_CHAT) {
          event.preventDefault();
          notify('오픈카톡방 입장 선택');
        }
      }}
    >
      <FlashDetailPage
        flash={{
          id: data.id,
          title: data.title,
          dateLabel: '2026.12.19 (토)',
          time: data.time,
          description: '세션 끝나고 근처에서 같이 저녁 먹어요. 메뉴는 모여서 정해요!',
          capacity: data.capacity,
          participants: data.participants,
          coverUrl: data.showCover ? coverUrl : undefined,
          deadlineLabel: '12.18 (금) 23:59',
          manuallyClosedAtLabel: closed ? '12.14 (월) 10:00' : undefined,
          openChatUrl: PREVIEW_CHAT,
        }}
        {...participation}
        isPast={false}
        recruitment={data.recruitment}
        canOpenManagement={participation.isHost}
        canOpenMemories={data.canOpenMemories}
        onBack={() => notify('뒤로가기 선택')}
        onJoin={join}
        onCancelParticipation={cancelParticipation}
        onOpenManagement={() => notify('번개 관리 선택')}
        onOpenMemories={() => notify('번개 기록 보기 선택')}
      />
    </section>
  );
}
