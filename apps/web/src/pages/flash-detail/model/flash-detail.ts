/** 번개 상세에 표시할 읽기 전용 정보입니다. 권한과 모집 상태는 상위에서 공급합니다. */
import type { POSITION_LABELS } from '@/shared/lib/position-label';

/** 방장과 본인 표시는 같은 멤버에 함께 적용할 수 있습니다. */
export type FlashParticipant = {
  readonly id: string;
  readonly name?: string;
  readonly teamName: string | null;
  readonly position: keyof typeof POSITION_LABELS | null;
  readonly isHost: boolean;
  readonly isMe: boolean;
};

/** 날짜는 요일을 포함합니다. 서버가 제공하지 않은 상세 정보는 생략할 수 있습니다. */
export type FlashDetail = {
  readonly id: string;
  readonly title?: string;
  readonly description?: string;
  readonly coverUrl?: string;
  readonly dateLabel?: string;
  readonly time: string | null;
  readonly deadlineLabel?: string;
  readonly manuallyClosedAtLabel?: string;
  readonly capacity?: number;
  readonly participantCount?: number;
  readonly openChatUrl?: string;
  readonly participants?: readonly FlashParticipant[];
};
