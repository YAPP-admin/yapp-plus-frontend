/** 소모임 정보와 참여자 탭에 필요한 읽기 전용 표시 값입니다. */
import type { POSITION_LABELS } from '@/shared/lib/position-label';

/** 선택 상태는 소모임 상세를 조합하는 상위 화면에서 관리합니다. */
export type StudyDetailTab = 'participants' | 'activity';

/** 서버 명단은 인원과 정원을 제공하고 검수 예시만 모집 상태와 문의 안내를 제공합니다. */
export type StudyDetail = {
  readonly id: string;
  readonly coverUrl: string | undefined;
  readonly title: string;
  readonly description: string;
  readonly participants: readonly {
    readonly id?: string;
    readonly name: string;
    readonly position: keyof typeof POSITION_LABELS | null;
    readonly generation: number | null;
    readonly isLeader: boolean;
  }[];
} & (
  | {
      readonly recruitment: null;
      readonly participantCount: number;

      /** 정원이 없는 소모임은 null입니다. */
      readonly capacity: number | null;
      readonly inquiry: null;
    }
  | { readonly recruitment: 'open' | 'closed'; readonly inquiry: string | null }
);
