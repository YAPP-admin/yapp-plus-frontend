/** 회원 목록·명단 등록·팀 배정에서 같은 직군 값과 기본 필터 문구를 공유한다. */
import type { GenerationRosterEntryRequest } from '@yapp-plus/api/generated';
import type { MemberPart } from './member';

/** 화면·CSV 직군을 생성 API 직군으로 변환하며 전체·미지정 선택값은 포함하지 않는다. */
export const API_POSITION_BY_MEMBER_PART = {
  pm: 'PM',
  design: 'DESIGN',
  android: 'ANDROID',
  ios: 'IOS',
  web: 'WEB',
  mobile: 'MOBILE',
  server: 'SERVER',
  'ai-native': 'AI_NATIVE',
} satisfies Record<MemberPart, GenerationRosterEntryRequest['position']>;

/** 팀 배정의 미지정 직군은 호출부가 처리하고 알려진 API 직군만 화면 값으로 바꾼다. */
export const MEMBER_PART_BY_API_POSITION = {
  PM: 'pm',
  DESIGN: 'design',
  ANDROID: 'android',
  IOS: 'ios',
  WEB: 'web',
  MOBILE: 'mobile',
  SERVER: 'server',
  AI_NATIVE: 'ai-native',
} satisfies Record<GenerationRosterEntryRequest['position'], MemberPart>;

/** 회원·출석 필터에서 동일하게 표시하는 기본 직군 문구다. */
export const MEMBER_PART_LABELS = {
  pm: 'PM',
  design: '디자인',
  android: 'Android',
  ios: 'iOS',
  web: 'Web',
  mobile: 'Mobile',
  server: 'Server',
  'ai-native': 'AI Native',
} satisfies Record<MemberPart, string>;
