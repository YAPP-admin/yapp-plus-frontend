import { z } from 'zod';
import { NOTICE_CATEGORY_LABELS } from '~/features/notice-management';

export const noticeCategorySchema = z.enum(['all', 'session', 'submission', 'operation']);

export type NoticeCategory = z.infer<typeof noticeCategorySchema>;

export const noticeSearchSchema = z.object({
  category: noticeCategorySchema.default('all').catch('all'),
  noticeError: z.literal('not-found').optional(),
});

export const noticeCategoryLabels = {
  all: '전체',
  ...NOTICE_CATEGORY_LABELS,
} satisfies Record<NoticeCategory, string>;
