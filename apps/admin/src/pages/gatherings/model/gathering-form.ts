/** 소모임 만들기 입력의 기본값과 필드별 검사 문구를 정의합니다. */
import { z } from 'zod';

/** 모임장·멤버로 고른 회원입니다. 참여 대상을 바꿔도 이름을 보여 주도록 ID와 함께 보관합니다. */
export type GatheringMember = { id: number; name: string; position: string | null };

const MAX_TITLE_LENGTH = 30;

const memberSchema = z.custom<GatheringMember>();

/** 기수 종료일과 멤버의 참여 대상은 조회 결과가 필요해 여기서 검사하지 않습니다. */
export const gatheringFormSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, '소모임 이름을 입력해 주세요.')
      .refine((value) => Array.from(value).length <= MAX_TITLE_LENGTH, {
        message: `소모임 이름은 ${MAX_TITLE_LENGTH}자까지 입력할 수 있어요.`,
      }),
    description: z.string().trim(),
    image: z.tuple([z.file()], '대표 이미지를 추가해 주세요.'),
    startDate: z.string().min(1, '활동 시작일을 선택해 주세요.'),
    endDate: z.string().min(1, '활동 종료일을 선택해 주세요.'),
    openChatUrl: z.union([
      z.literal(''),
      z.url({ protocol: /^https$/, error: 'https://로 시작하는 주소를 입력해 주세요.' }),
    ]),
    generationIds: z.array(z.string()).min(1, '기수를 하나 이상 골라 주세요.'),
    memberCategories: z
      .array(z.enum(['PLAYER', 'ACTIVE_STAFF', 'FORMER_STAFF', 'OB', 'COMPLETED_MEMBER']))
      .min(1, '회원 분류를 하나 이상 골라 주세요.'),
    leader: z.tuple([memberSchema], '모임장을 골라 주세요.'),
    members: z.array(memberSchema).min(1, '멤버를 1명 이상 추가해 주세요.'),
  })
  .refine(({ startDate, endDate }) => !startDate || !endDate || startDate <= endDate, {
    path: ['endDate'],
    message: '활동 종료일은 시작일보다 빠를 수 없어요.',
    when: () => true,
  });

export type GatheringFormOutput = z.output<typeof gatheringFormSchema>;

/** 입력 중에는 이미지와 모임장이 비어 있을 수 있습니다. */
export type GatheringFormValues = Omit<
  z.input<typeof gatheringFormSchema>,
  'image' | 'leader' | 'memberCategories'
> & {
  image: File[];
  leader: GatheringMember[];
  memberCategories: string[];
};

/** 참여 대상은 현재 기수의 활동회원·활동 운영진으로 시작합니다. */
export function gatheringFormDefaults(currentGenerationId: number): GatheringFormValues {
  return {
    title: '',
    description: '',
    image: [],
    startDate: '',
    endDate: '',
    openChatUrl: '',
    generationIds: [String(currentGenerationId)],
    memberCategories: ['PLAYER', 'ACTIVE_STAFF'],
    leader: [],
    members: [],
  };
}
