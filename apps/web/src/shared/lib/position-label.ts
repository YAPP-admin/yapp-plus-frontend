/** 명단 화면들이 사용하는 서버 직군 enum의 표시 문구를 한곳에서 관리합니다. */
import type { UserProfileResponse } from '@yapp-plus/api/generated';

/** 미지정 직군의 생략·대체 표시는 각 화면에서 결정합니다. */
export const POSITION_LABELS = {
  PM: 'PM',
  DESIGN: 'Designer',
  WEB: 'Web',
  ANDROID: 'Android',
  IOS: 'iOS',
  MOBILE: 'Mobile',
  SERVER: 'Server',
  AI_NATIVE: 'AI Native',
} satisfies Record<NonNullable<UserProfileResponse['position']>, string>;
