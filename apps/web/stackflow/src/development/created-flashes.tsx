/** 생성 결과와 등록 사진은 현재 검수 흐름에만 보관하고 표시용 값은 같은 초안에서 만듭니다. */
import { useEffect, useRef, useState } from 'react';
import { getFlashStartTime } from '@/features/flash-form';
import type { FlashCreateDraft } from '@/pages/flash-create';
import { FlashDetailPage, type FlashDetail } from '@/pages/flash-detail';
import type { MoimListItem } from '@/pages/moim-list';
import { formatKoreanDate, koreanDateString } from '@/shared/lib/korean-date-time';
import { useSnackbarMessage } from '@/shared/ui/use-snackbar-message';
import type { MoimPreviewScenario } from './moim-preview-scenarios';

type CreatedFlash = {
  id: string;
  draft: FlashCreateDraft;
  coverUrl: string;
};

function toDetail({ id, draft: { basic, schedule }, coverUrl }: CreatedFlash, viewerId: string) {
  return {
    id,
    title: basic.title,
    description: basic.body,
    coverUrl,
    dateLabel: formatKoreanDate(schedule.startsDate),
    time: getFlashStartTime(schedule),
    deadlineLabel: `${formatKoreanDate(schedule.recruitmentDeadlineDate).slice(5)} ${schedule.recruitmentDeadlineTime}`,
    capacity: Number(schedule.capacity),
    openChatUrl: schedule.openChatUrl,
    participants: [
      { id: viewerId, name: '가상 회원', teamName: null, position: null, isHost: true, isMe: true },
    ],
  } satisfies FlashDetail;
}

function toListItem(flash: ReturnType<typeof toDetail>): MoimListItem {
  return {
    type: 'flash',
    id: flash.id,
    title: flash.title,
    description: flash.description,
    imageUrl: flash.coverUrl,
    dateLabel: flash.dateLabel.slice(5),
    time: flash.time,
    recruitment: 'open',
    capacity: flash.capacity,
    participantCount: flash.participants.length,
  };
}

/** 검수 기준일에 열리는 번개는 COM-04 목록과 분리하되 같은 ID로 상세 검수를 지원합니다. */
export function useCreatedFlashes({ viewerId, referenceTime }: MoimPreviewScenario) {
  const [created, setCreated] = useState<CreatedFlash[]>([]);
  const nextIdRef = useRef(0);
  const urlsRef = useRef(new Set<string>());
  useEffect(() => {
    const owned = urlsRef.current;

    return () => {
      owned.forEach((url) => URL.revokeObjectURL(url));
      owned.clear();
    };
  }, []);

  function create(draft: FlashCreateDraft) {
    const coverUrl = URL.createObjectURL(draft.basic.photo.file);
    urlsRef.current.add(coverUrl);
    const flash = { id: `local-flash-${++nextIdRef.current}`, draft, coverUrl };
    setCreated((previous) => [flash, ...previous]);
  }

  const now = Date.parse(referenceTime);
  const today = koreanDateString(now);
  const items: MoimListItem[] = [];
  const sameDay: FlashDetail[] = [];
  const details = new Map<string, FlashDetail>();

  for (const entry of created) {
    const detail = toDetail(entry, viewerId);
    details.set(entry.id, detail);

    if (entry.draft.schedule.startsDate > today) {
      items.push(toListItem(detail));
    } else if (entry.draft.schedule.startsDate === today) {
      sameDay.push(detail);
    }
  }

  return { now, create, items, sameDay, details };
}

/** 방장으로 상세를 검수하며 외부 채팅방으로 실제 이동하지 않습니다. */
export function CreatedFlashDetail({ flash, onBack }: { flash: FlashDetail; onBack: () => void }) {
  const notify = useSnackbarMessage();

  return (
    <div
      onClickCapture={(event) => {
        if (event.target instanceof Element && event.target.closest('a')) {
          event.preventDefault();
          notify('오픈카톡방 입장 선택');
        }
      }}
    >
      <FlashDetailPage
        flash={flash}
        isHost
        isParticipating
        isPast={false}
        recruitment="open"
        canJoin={false}
        canCancelParticipation={false}
        canOpenManagement={false}
        canOpenMemories={false}
        onJoin={() => {}}
        onCancelParticipation={() => {}}
        onOpenManagement={() => {}}
        onOpenMemories={() => {}}
        onBack={onBack}
      />
    </div>
  );
}
