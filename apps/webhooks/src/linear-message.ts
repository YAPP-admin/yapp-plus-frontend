// Linear 큐 계약은 원본 대신 길이를 제한한 표시 정보만 보관합니다.
import { z } from 'zod';

export const linearUrlSchema = z
  .url()
  .refine((value) => {
    const url = new URL(value);
    return (
      url.protocol === 'https:' &&
      url.hostname === 'linear.app' &&
      !url.username &&
      !url.password &&
      !url.port
    );
  })
  .transform((value) => {
    const url = new URL(value);
    url.search = '';
    return url.toString();
  });

export const linearMessageSchema = z.object({
  source: z.literal('linear'),
  version: z.literal(1),
  traceId: z.uuid(),
  kind: z.enum(['create', 'update', 'remove', 'comment']),
  title: z.string().min(1).max(256),
  url: linearUrlSchema,
  occurredAt: z.iso.datetime().optional(),
  author: z.string().max(100).optional(),
  preview: z.string().max(500).optional(),
  fields: z
    .array(z.object({ name: z.string().min(1).max(100), value: z.string().min(1).max(300) }))
    .max(5),
  extraChanges: z.number().int().nonnegative(),
});
export type LinearMessageV1 = z.infer<typeof linearMessageSchema>;

// 표시 문자열을 제한하고 잘린 UTF-16 쌍이 남지 않도록 합니다.
export function linearText(value: string, maximum: number): string {
  const text = value.trim();
  return text.length > maximum
    ? `${text.slice(0, maximum - 1).replace(/[\uD800-\uDBFF]$/, '')}…`
    : text;
}
