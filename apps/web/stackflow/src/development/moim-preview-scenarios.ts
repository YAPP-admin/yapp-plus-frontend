/** 개발 검수의 가상 입력을 정의합니다. 제품 화면 모델이나 서버 계약이 아닙니다. */
import type { MoimPostRequirements } from '@/features/moim-post-editor';

/** 역할·허용값은 예시별 입력이며 실제 회원 권한을 계산하지 않습니다. */
export type MoimPreviewScenario = {
  readonly id: string;
  readonly label: string;
  readonly description: string;
  readonly viewerId: string;
  readonly referenceTime: string;
  readonly timeZone: 'Asia/Seoul';
  readonly data:
    | { readonly kind: 'empty' }
    | {
        readonly kind: 'study';
        readonly id: string;
        readonly title: string;
        readonly role: 'participant';
        readonly canLike: boolean;
        readonly canComment: boolean;
        readonly canCreateCertification: boolean;
        readonly canEditNewCertification: boolean;
        readonly canDeleteNewCertification: boolean;
        readonly requirements: MoimPostRequirements;
      }
    | {
        readonly kind: 'flash';
        readonly id: string;
        readonly title: string;
        readonly time: string | null;
        readonly capacity: number;
        readonly showCover: boolean;
        readonly canOpenMemories: boolean;
        readonly role: 'visitor' | 'host' | 'participant';
        readonly recruitment: 'open' | 'closed';
        readonly canJoin: boolean;
        readonly canCancelParticipation: boolean;
        readonly canCloseRecruitment: boolean;
      };
};

const REVIEW_CONTEXT = {
  viewerId: 'moim-preview-viewer',
  referenceTime: '2026-12-14T12:00:00+09:00',
  timeZone: 'Asia/Seoul',
} as const;

/** 검수 요약과 목록에서 동일한 대상을 가리키는 예시입니다. */
export const PREVIEW_STUDY = { id: 'preview-study', title: 'iOS 아키텍처 소모임' } as const;
export const PREVIEW_FLASH = { id: 'preview-flash', title: '세션 끝나고 공덕 저녁' } as const;

/** 목록 인원과 상세 명단에 같은 가상 멤버를 사용합니다. */
export const FLASH_MEMBERS = [
  { id: 'host', name: '최야뿌', teamName: '1팀', position: 'PM' },
  { id: 'designer', name: '이야뿌', teamName: '2팀', position: 'DESIGN' },
  { id: 'web', name: '강야뿌', teamName: '3팀', position: 'WEB' },
  { id: 'android', name: '한야뿌', teamName: '1팀', position: 'ANDROID' },
  { id: 'ios', name: '윤야뿌', teamName: '4팀', position: 'IOS' },
] as const;

const VISITOR_FLASH = {
  ...PREVIEW_FLASH,
  time: '18:30',
  capacity: 8,
  kind: 'flash',
  role: 'visitor',
  recruitment: 'open',
  showCover: false,
  canOpenMemories: false,
  canJoin: true,
  canCancelParticipation: false,
  canCloseRecruitment: false,
} as const;

/** 기록 열람과 대표 사진은 모집·시간과 독립된 검수 입력입니다. */
export const FLASH_EXAMPLES = {
  visitor: VISITOR_FLASH,
  participant: {
    ...VISITOR_FLASH,
    role: 'participant',
    canJoin: false,
    canCancelParticipation: true,
  },
  overCapacity: { ...VISITOR_FLASH, time: null, capacity: 4, showCover: true },
  host: { ...VISITOR_FLASH, role: 'host', canJoin: false, canCloseRecruitment: true },
  closed: {
    ...VISITOR_FLASH,
    role: 'participant',
    recruitment: 'closed',
    canJoin: false,
    canOpenMemories: true,
  },
} as const;

/** 작성 조건은 개발 검수 가정이며 실제 참여자 권한을 계산하지 않습니다. */
export const DEFAULT_MOIM_SCENARIO = {
  ...REVIEW_CONTEXT,
  id: 'study-participant',
  label: '소모임 참여자',
  description: '인증 작성을 허용하고 사진 1장 이상과 내용을 필수로 둔 예시입니다.',
  data: {
    kind: 'study',
    ...PREVIEW_STUDY,
    role: 'participant',
    canLike: true,
    canComment: true,
    canCreateCertification: true,
    canEditNewCertification: true,
    canDeleteNewCertification: true,
    requirements: { minPhotos: 1, bodyRequired: true },
  },
} satisfies MoimPreviewScenario;

/** 예시 순서는 선택 UI에 그대로 사용합니다. 후속 기능의 전체 경우의 수를 대신하지 않습니다. */
export const MOIM_PREVIEW_SCENARIOS: readonly MoimPreviewScenario[] = [
  DEFAULT_MOIM_SCENARIO,
  {
    ...REVIEW_CONTEXT,
    id: 'flash-visitor',
    label: '모집 중 번개 비참여자',
    description: '시작 전·정원 미달이며 참여를 허용한 예시입니다.',
    data: FLASH_EXAMPLES.visitor,
  },
  {
    ...REVIEW_CONTEXT,
    id: 'flash-participant',
    label: '모집 중 번개 참여자',
    description: '오픈카톡 입장과 참여 취소를 허용합니다.',
    data: FLASH_EXAMPLES.participant,
  },
  {
    ...REVIEW_CONTEXT,
    id: 'flash-over-capacity',
    label: '시간 미정 · 정원 초과 번개',
    description: '시간이 미정이며 정원을 초과해도 참여할 수 있습니다.',
    data: FLASH_EXAMPLES.overCapacity,
  },
  {
    ...REVIEW_CONTEXT,
    id: 'flash-host',
    label: '모집 중 번개 방장',
    description: '시작 전 수동 마감을 허용합니다. 방장은 참여자이며 참여 취소는 불가합니다.',
    data: FLASH_EXAMPLES.host,
  },
  {
    ...REVIEW_CONTEXT,
    id: 'flash-closed-participant',
    label: '마감된 번개 참여자',
    description:
      '참여·취소가 불가합니다. 마감만으로 지난 번개나 기록 작성 가능 여부를 정하지 않습니다.',
    data: FLASH_EXAMPLES.closed,
  },
  {
    ...DEFAULT_MOIM_SCENARIO,
    id: 'study-text',
    label: '소모임 인증 · 사진 선택',
    description: '내용만 필수입니다.',
    data: { ...DEFAULT_MOIM_SCENARIO.data, requirements: { minPhotos: 0, bodyRequired: true } },
  },
  {
    ...DEFAULT_MOIM_SCENARIO,
    id: 'study-photo',
    label: '소모임 인증 · 내용 선택',
    description: '사진 1장 이상만 필수입니다.',
    data: { ...DEFAULT_MOIM_SCENARIO.data, requirements: { minPhotos: 1, bodyRequired: false } },
  },
  {
    ...DEFAULT_MOIM_SCENARIO,
    id: 'study-read-only',
    label: '소모임 인증 · 작성 불가',
    description: '활동 인증을 열람할 수 있지만 작성할 수 없습니다.',
    data: {
      ...DEFAULT_MOIM_SCENARIO.data,
      canLike: false,
      canComment: false,
      canCreateCertification: false,
    },
  },
  {
    ...REVIEW_CONTEXT,
    id: 'empty',
    label: '빈 데이터',
    description: '가상 회원만 있고 모임과 대상별 행동은 없는 예시입니다.',
    data: { kind: 'empty' },
  },
];
