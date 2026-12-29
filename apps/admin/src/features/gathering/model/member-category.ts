/** 소모임 참여 대상의 회원 분류를 화면 문구로 바꿉니다. */
import type { AdminGatheringTargetRequest } from '@yapp-plus/api/generated';

type MemberCategory = AdminGatheringTargetRequest['memberCategories'][number];

/** 키 순서는 회원 분류를 고르는 목록의 표시 순서입니다. */
export const GATHERING_MEMBER_CATEGORY_LABELS: Record<MemberCategory, string> = {
  PLAYER: '활동회원',
  ACTIVE_STAFF: '활동 운영진',
  FORMER_STAFF: '이전 운영진',
  OB: '정회원(OB)',
  COMPLETED_MEMBER: '수료회원',
};
