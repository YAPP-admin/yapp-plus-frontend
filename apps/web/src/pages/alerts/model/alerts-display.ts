/** 알림 목록의 표시 형식과 공지 상세로 이동할 수 있는 항목을 정의합니다. */
import type { UserNotificationListItemResponse } from '@yapp-plus/api/generated';
import { koreanTimestamp } from '@/shared/lib/korean-date-time';

/** 실제 공지 링크를 만들 수 있도록 대상 공지 ID가 있는 알림입니다. */
export type NoticeAlert = UserNotificationListItemResponse & { type: 'POST'; postId: number };

/** 공지 유형이더라도 이동할 공지 ID가 없으면 일반 텍스트로 표시합니다. */
export function isNoticeAlert(item: UserNotificationListItemResponse): item is NoticeAlert {
  return item.type === 'POST' && item.postId !== null;
}

/** 알림함의 발송 날짜를 목록에 표시할 한국어 날짜 문구로 변환한다. */
export function alertSentDateLabel(sentDate: string): string {
  const timestamp = koreanTimestamp(sentDate);

  return new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    month: 'long',
    day: 'numeric',
  }).format(new Date(timestamp));
}
