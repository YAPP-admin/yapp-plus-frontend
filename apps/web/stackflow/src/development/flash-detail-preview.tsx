/** 검수 역할을 상세 화면 입력으로 바꾸고 선택 결과만 로컬에 표시합니다. */
import { SnackbarProvider } from '@yapp-plus/ui';
import { SNACKBAR_REGION_STYLE } from '@/shared/ui/snackbar-region';
import { useSnackbarMessage } from '@/shared/ui/use-snackbar-message';
import { FlashDetailPage, type FlashParticipant } from '@/pages/flash-detail';
import { FLASH_MEMBERS, type MoimPreviewScenario } from './moim-preview-scenarios';
import coverUrl from './moim-thumbnail.png';

type FlashData = Extract<MoimPreviewScenario['data'], { kind: 'flash' }>;

const PREVIEW_CHAT = 'https://open.kakao.com/o/yappPreview';

/** 예시 전환과 초기화 시 상위 키로 마지막 동작을 폐기합니다. */
export function FlashDetailPreview({ data }: { data: FlashData }) {
  return (
    <SnackbarProvider regionStyle={SNACKBAR_REGION_STYLE}>
      <PreviewContent data={data} />
    </SnackbarProvider>
  );
}

function PreviewContent({ data }: { data: FlashData }) {
  const notify = useSnackbarMessage();
  const isHost = data.role === 'host';
  const closed = data.recruitment === 'closed';
  const participants: FlashParticipant[] = FLASH_MEMBERS.map((member) => ({
    ...member,
    isHost: member.id === 'host',
    isMe: member.id === 'host' ? isHost : member.id === 'designer' && data.role === 'participant',
  }));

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
          participants,
          coverUrl: data.showCover ? coverUrl : undefined,
          deadlineLabel: '12.18 (금) 23:59',
          manuallyClosedAtLabel: closed ? '12.14 (월) 10:00' : undefined,
          openChatUrl: PREVIEW_CHAT,
        }}
        isHost={isHost}
        isParticipating={data.role !== 'visitor'}
        isPast={false}
        recruitment={data.recruitment}
        canJoin={data.canJoin}
        canCancelParticipation={data.canCancelParticipation}
        canOpenManagement={isHost}
        canOpenMemories={data.canOpenMemories}
        onBack={() => notify('뒤로가기 선택')}
        onJoin={() => notify('참여하기 선택')}
        onCancelParticipation={() => notify('참여 취소하기 선택')}
        onOpenManagement={() => notify('번개 관리 선택')}
        onOpenMemories={() => notify('번개 기록 보기 선택')}
      />
    </section>
  );
}
