/** 웹 화면에서 사용하는 포지션별 캐릭터 에셋 경로를 한곳에서 관리합니다. */
import type { UserProfileResponse } from '@yapp-plus/api/generated';

const positionProfileImage = {
  PM: '/images/my/profile-pm.svg',
  DESIGN: '/images/my/profile-design.svg',
  WEB: '/images/my/profile-web.svg',
  MOBILE: '/images/my/profile-mobile.svg',
  ANDROID: '/images/my/profile-mobile.svg',
  IOS: '/images/my/profile-mobile.svg',
  SERVER: '/images/my/profile-server.svg',
  AI_NATIVE: '/images/my/profile-ai-native.svg',
} satisfies Record<NonNullable<UserProfileResponse['position']>, string>;

/** 검증된 API 포지션을 받으며, 소속 정보가 없으면 기본 프로필 경로를 반환합니다. */
export function getPositionProfileImage(position: UserProfileResponse['position'] | undefined) {
  return position == null ? '/images/my/user-profile.svg' : positionProfileImage[position];
}
