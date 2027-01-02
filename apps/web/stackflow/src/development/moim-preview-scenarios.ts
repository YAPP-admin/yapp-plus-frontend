/** 개발 검수의 가상 입력을 정의합니다. 제품 화면 모델이나 서버 계약이 아닙니다. */
import type { FlashParticipant } from '@/pages/flash-detail';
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
        readonly participants: readonly FlashParticipant[];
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
const FLASH_MEMBERS = [
  { id: 'host', name: '최야뿌', teamName: '1팀', position: 'PM' },
  { id: 'designer', name: '이야뿌', teamName: '2팀', position: 'DESIGN' },
  { id: 'web', name: '강야뿌', teamName: '3팀', position: 'WEB' },
  { id: 'android', name: '한야뿌', teamName: '1팀', position: 'ANDROID' },
  { id: 'ios', name: '윤야뿌', teamName: '4팀', position: 'IOS' },
] as const;

/** 목록과 상세가 공유하는 한 번개의 현재 검수 데이터입니다. */
export type FlashData = Extract<MoimPreviewScenario['data'], { kind: 'flash' }>;

/** 가상 회원은 일반 참여 시 방장 다음에 표시합니다. */
const FLASH_VIEWER: FlashParticipant = {
  id: REVIEW_CONTEXT.viewerId,
  name: '김야뿌',
  teamName: '4팀',
  position: 'DESIGN',
  isHost: false,
  isMe: true,
};

const participants = FLASH_MEMBERS.map((member) => ({
  ...member,
  isHost: member.id === 'host',
  isMe: false,
}));

/** 검수 예시의 허용값은 참여 상태가 바뀌어도 유지하고 현재 실행할 수 있는 동작만 표시합니다. */
export function getFlashParticipation(data: FlashData) {
  const me = data.participants.find((member) => member.isMe);
  const open = data.recruitment === 'open';

  return {
    isHost: me?.isHost ?? false,
    isParticipating: Boolean(me),
    canJoin: open && !me && data.canJoin,
    canCancelParticipation: open && Boolean(me && !me.isHost) && data.canCancelParticipation,
  };
}

/** 방장을 맨 앞에 두고 기존 멤버의 순서를 유지합니다. */
export function addFlashViewer(members: readonly FlashParticipant[]) {
  return [...members.slice(0, 1), FLASH_VIEWER, ...members.slice(1)];
}

const VISITOR_FLASH = {
  ...PREVIEW_FLASH,
  time: '18:30',
  capacity: 8,
  kind: 'flash',
  participants,
  recruitment: 'open',
  showCover: false,
  canOpenMemories: false,
  canJoin: true,
  canCancelParticipation: true,
  canCloseRecruitment: false,
} as const;

/** 기록 열람과 대표 사진은 모집·시간과 독립된 검수 입력입니다. */
export const FLASH_EXAMPLES = {
  visitor: VISITOR_FLASH,
  participant: { ...VISITOR_FLASH, participants: addFlashViewer(participants) },
  full: { ...VISITOR_FLASH, capacity: participants.length },
  overCapacity: { ...VISITOR_FLASH, time: null, capacity: 4, showCover: true },
  restricted: { ...VISITOR_FLASH, canJoin: false },
  host: {
    ...VISITOR_FLASH,
    participants: participants.map((member) => ({ ...member, isMe: member.isHost })),
    canJoin: false,
    canCancelParticipation: false,
    canCloseRecruitment: true,
  },
  closed: {
    ...VISITOR_FLASH,
    participants: addFlashViewer(participants),
    canCancelParticipation: false,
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
    id: 'flash-full',
    label: '정원 도달 번개',
    description: '정원이 차도 모집 중이면 참여할 수 있습니다.',
    data: FLASH_EXAMPLES.full,
  },
  {
    ...REVIEW_CONTEXT,
    id: 'flash-restricted',
    label: '참여 제한 번개',
    description: '정원과 관계없이 참여를 허용하지 않은 검수 입력입니다.',
    data: FLASH_EXAMPLES.restricted,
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
    viewerId: 'host',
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
