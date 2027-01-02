/** 관리자 공지의 API 종류·대상을 목록·상세·편집 화면의 표현으로 변환한다. */
import type { PostAudienceResponse } from '@yapp-plus/api/generated';
import type { NoticeContent } from './notice';

/** 전체 목록 필터를 제외한 공지 종류만 API 값으로 변환한다. */
export const API_TYPE_BY_NOTICE_CATEGORY = {
  session: 'SESSION',
  submission: 'ASSIGNMENT',
  operation: 'OPERATION',
} as const;

/** 공지 종류 선택과 목록·상세가 공유하는 문구이며 전체 필터는 포함하지 않는다. */
export const NOTICE_CATEGORY_LABELS = {
  session: '세션',
  submission: '과제',
  operation: '기타',
} satisfies Record<NoticeContent['category'], string>;

/** 명세상 string인 관리자 공지의 미지원 종류는 기존과 같이 기타로 표시한다. */
export function toNoticeCategory(type: string): NoticeContent['category'] {
  if (type === 'SESSION') {
    return 'session';
  }

  return type === 'ASSIGNMENT' ? 'submission' : 'operation';
}

/** 목록·상세에 같은 종류 문구를 표시하며 미지원 종류는 기타로 처리한다. */
export function getNoticeCategoryLabel(type: string) {
  return NOTICE_CATEGORY_LABELS[toNoticeCategory(type)];
}

const AUDIENCE_LABELS = {
  ALL_USERS: '전체 사용자',
  PLAYER: '활동회원',
  OB: '정회원',
  COMPLETED_MEMBER: '수료회원',
} as const;

/** 직군 대상은 API 직군 원문을 보존하며 그룹 대상이 없으면 전체 사용자를 표시한다. */
export function getNoticeAudienceLabel(audience: PostAudienceResponse) {
  return audience.type === 'POSITION'
    ? `활동회원 · ${audience.positions.join(', ')}`
    : AUDIENCE_LABELS[audience.target ?? 'ALL_USERS'];
}
