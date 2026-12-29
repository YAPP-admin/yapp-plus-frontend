/** 모임 목록의 표시 입력입니다. 모집 여부와 표시 순서는 공급자가 결정합니다. */

/** 날짜는 요일을 포함한 표시값이며 시간이 미정이어도 반드시 제공합니다. */
export type MoimListItem = {
  readonly type: 'study' | 'flash';
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly imageUrl?: string;
  readonly generation?: number;
  readonly dateLabel: string;
  readonly time: string | null;
  readonly recruitment: 'open' | 'closed';
  readonly participantCount: number;

  /** 정원이 없는 모임은 null입니다. */
  readonly capacity: number | null;
};

/** 전체 기수에 걸쳐 유형 하나를 선택하거나 모든 항목을 봅니다. */
export type MoimFilter = 'all' | MoimListItem['type'];
