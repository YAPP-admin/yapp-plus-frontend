/** 마이페이지가 생성 프로필 응답을 화면 문구와 캐릭터 경로로 변환합니다. */
import { getPositionProfileImage } from '@/shared/lib/position-profile-image';
import type { UserProfileResponse } from '@yapp-plus/api/generated';

const membershipStatusLabel = {
  PLAYER: '활동회원',
  OB: 'OB',
  COMPLETED_MEMBER: '수료회원',
  DEFERRED: '유예 회원',
  STAFF: '운영진',
} satisfies Record<NonNullable<UserProfileResponse['membershipStatus']>, string>;

const positionLabel = {
  PM: 'PM',
  DESIGN: 'Design',
  WEB: 'Web',
  MOBILE: 'Mobile',
  ANDROID: 'Android',
  IOS: 'iOS',
  SERVER: 'Server',
  AI_NATIVE: 'AI Native',
} satisfies Record<NonNullable<UserProfileResponse['position']>, string>;

/** 서버가 선택한 소속을 표시하며, 직군이 없으면 기본 캐릭터를 사용합니다. */
export function toProfileDisplay(profile: UserProfileResponse) {
  return {
    name: profile.name,
    profileImageSrc: getPositionProfileImage(profile.position),
    membershipStatus:
      profile.membershipStatus === null ? '—' : membershipStatusLabel[profile.membershipStatus],
    generation: profile.generationNumber === null ? '—' : `${profile.generationNumber}기`,
    teamName: profile.team?.teamName ?? null,
    position: profile.position === null ? '—' : positionLabel[profile.position],
  };
}
