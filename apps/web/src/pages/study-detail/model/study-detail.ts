/** 소모임 정보와 참여자 탭에 필요한 읽기 전용 표시 값입니다. */
import type { POSITION_LABELS } from '@/shared/lib/position-label';

/** 선택 상태는 소모임 상세를 조합하는 상위 화면에서 관리합니다. */
export type StudyDetailTab = 'participants' | 'activity';

/** 참여자 순서와 모집 상태, 문의 문구는 각각 제공된 값을 따릅니다. */
export type StudyDetail = {
  readonly id: string;
  readonly coverUrl: string;
  readonly title: string;
  readonly description: string;
  readonly participants: readonly {
    readonly id: string;
    readonly name: string;
    readonly position: keyof typeof POSITION_LABELS;
    readonly generation: number;
    readonly isLeader: boolean;
  }[];
  readonly recruitment: 'open' | 'closed';
  readonly inquiry: string | null;
};
