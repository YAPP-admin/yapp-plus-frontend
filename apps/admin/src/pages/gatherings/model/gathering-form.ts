/** 소모임 만들기 입력의 기본값과 필드별 검사 문구를 정의합니다. */
import { z } from 'zod';
import type { GATHERING_MEMBER_CATEGORY_LABELS } from '~/features/gathering';

type MemberCategory = keyof typeof GATHERING_MEMBER_CATEGORY_LABELS;

const MAX_TITLE_LENGTH = 30;

/** 기수 활동 기간은 API가 제공하지 않아 종료일이 시작일보다 빠른지만 검사합니다. */
export const gatheringFormSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, '소모임 이름을 입력해 주세요.')
      .refine((value) => Array.from(value).length <= MAX_TITLE_LENGTH, {
        message: `소모임 이름은 ${MAX_TITLE_LENGTH}자까지 입력할 수 있어요.`,
      }),
    description: z.string(),
    startDate: z.string().min(1, '활동 시작일을 선택해 주세요.'),
    endDate: z.string().min(1, '활동 종료일을 선택해 주세요.'),
    openChatUrl: z.union([
      z.literal(''),
      z.url({ protocol: /^https$/, error: 'https://로 시작하는 주소를 입력해 주세요.' }),
    ]),
    generationIds: z.array(z.string()).min(1, '기수를 하나 이상 골라 주세요.'),
    memberCategories: z.array(z.string()).min(1, '회원 분류를 하나 이상 골라 주세요.'),
    leaderIds: z.array(z.number()).length(1, '모임장을 골라 주세요.'),
    memberIds: z.array(z.number()).min(1, '멤버를 1명 이상 추가해 주세요.'),
  })
  .refine(({ startDate, endDate }) => !startDate || !endDate || startDate <= endDate, {
    path: ['endDate'],
    message: '활동 종료일은 시작일보다 빠를 수 없어요.',
    when: () => true,
  });

export type GatheringFormValues = z.input<typeof gatheringFormSchema>;

/** 참여 대상은 현재 기수의 활동회원·활동 운영진으로 시작합니다. */
export function gatheringFormDefaults(currentGenerationId: number): GatheringFormValues {
  return {
    title: '',
    description: '',
    startDate: '',
    endDate: '',
    openChatUrl: '',
    generationIds: [String(currentGenerationId)],
    memberCategories: ['PLAYER', 'ACTIVE_STAFF'] satisfies MemberCategory[],
    leaderIds: [],
    memberIds: [],
  };
}

/** 회원 검색 API를 연결하기 전까지 검색 동작을 확인하는 예시이며 실제 회원이 아닙니다. */
export const EXAMPLE_MEMBERS = [
  { id: 1, name: '예시 회원 1', position: 'Server' },
  { id: 2, name: '예시 회원 2', position: 'Mobile' },
  { id: 3, name: '예시 회원 3', position: 'Web' },
  { id: 4, name: '예시 회원 4', position: 'Design' },
];
