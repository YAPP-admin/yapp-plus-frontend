/** 소모임 활동 탭에 필요한 주차 정보와 공통 게시물의 인증 유형을 정의합니다. */
import type { MoimPostData } from '@/features/moim-post';

/** label은 도장 아래의 짧은 문구, weekLabel은 목록 제목입니다. 이번 주 여부와 도장 상태는 독립적입니다. */
export type StudyActivityWeek = {
  readonly id: string;
  readonly label: string;
  readonly weekLabel: string;
  readonly isCurrent: boolean;
  readonly stamp: 'done' | 'none' | 'pending';
};

/** 소모임 ID와 주차 ID가 있는 인증 게시물만 활동 목록에 사용합니다. */
export type StudyCertificationPost = Extract<MoimPostData, { kind: 'certification' }>;
