/** 소모임 만들기 입력의 기본값과 필드별 검사 문구를 정의합니다. */
import { z } from 'zod';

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
  })
  .refine(({ startDate, endDate }) => !startDate || !endDate || startDate <= endDate, {
    path: ['endDate'],
    message: '활동 종료일은 시작일보다 빠를 수 없어요.',
    when: () => true,
  });

export type GatheringFormValues = z.input<typeof gatheringFormSchema>;

export const gatheringFormDefaults: GatheringFormValues = {
  title: '',
  description: '',
  startDate: '',
  endDate: '',
  openChatUrl: '',
};
