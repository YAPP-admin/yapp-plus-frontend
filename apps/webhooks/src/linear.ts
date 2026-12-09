// 공식 SDK로 발신자를 검증하고 이슈·새 이슈 댓글만 최소 큐 메시지로 변환합니다.
import { Buffer } from 'node:buffer';

import { LinearWebhookClient, type LinearWebhookEventTypeMap } from '@linear/sdk/webhooks';
import { z } from 'zod';

import {
  linearMessageSchema,
  linearText,
  linearUrlSchema,
  type LinearMessageV1,
} from './linear-message';

type IssueData = LinearWebhookEventTypeMap['Issue']['data'];
type CommentData = LinearWebhookEventTypeMap['Comment']['data'];
const named = z.object({ name: z.string() });
// 공식 원시 필드 계약을 확인하면서 불필요한 사용자 정보·내부 속성은 제거합니다.
const issueSchema = z.object({
  identifier: z.string().min(1),
  title: z.string().min(1),
  description: z.string().nullish(),
  priority: z.number().int().min(0).max(4).optional(),
  state: named.nullish(),
  assignee: named.nullish(),
  dueDate: z.string().nullish(),
}) satisfies z.ZodType<
  Pick<IssueData, 'identifier' | 'title' | 'description' | 'dueDate'> &
    Partial<Pick<IssueData, 'priority'>>
>;
const commentSchema = z.object({
  body: z.string(),
  issueId: z.string().nullish(),
  issue: z.object({ identifier: z.string(), title: z.string().optional() }).nullish(),
  user: named.nullish(),
}) satisfies z.ZodType<Pick<CommentData, 'body' | 'issueId'>>;
const headerSchema = z.object({ type: z.string(), action: z.string() });
const payloadSchema = headerSchema.extend({
  data: z.unknown(),
  url: linearUrlSchema,
  createdAt: z.iso.datetime().nullish(),
  actor: z.object({ name: z.string().optional(), service: z.string().optional() }).nullish(),
  updatedFrom: z.record(z.string(), z.unknown()).optional(),
});
const priorities = ['미지정', '긴급', '높음', '보통', '낮음'];
const labels = new Map([
  ['state', '상태'],
  ['assignee', '담당자'],
  ['priority', '우선순위'],
  ['dueDate', '일정'],
  ['title', '제목'],
  ['description', '설명'],
  ['labels', '라벨'],
  ['labelIds', '라벨'],
  ['projectId', '프로젝트'],
  ['cycleId', '사이클'],
  ['updatedAt', '수정 시각'],
]);
const order = ['상태', '담당자', '우선순위', '일정', '제목'];
const aliases = new Map([
  ['stateId', 'state'],
  ['assigneeId', 'assignee'],
]);

const formatChangeValue = (key: string, value: unknown): string | undefined => {
  if (key === 'state' || key === 'assignee') {
    if (value === null) {
      return '미지정';
    }
    const parsed = named.safeParse(value);
    return parsed.success ? linearText(parsed.data.name, 100) : undefined;
  }
  if (key === 'priority' && typeof value === 'number') {
    return priorities[value];
  }
  if (key === 'dueDate' || key === 'title') {
    if (value === null) {
      return '미지정';
    }
    return typeof value === 'string' ? linearText(value, 100) : undefined;
  }
  return undefined;
};

// 이전 값과 현재 값을 비교해 Discord에 표시할 변경 목록을 만듭니다.
const formatIssueChanges = (
  previous: Record<string, unknown>,
  current: z.infer<typeof issueSchema>,
) => {
  const keys = [...new Set(Object.keys(previous).map((key) => aliases.get(key) ?? key))];
  const sorted = keys.toSorted((a, b) => {
    const aName = labels.get(a) ?? a;
    const bName = labels.get(b) ?? b;
    const rank = (name: string) => (order.includes(name) ? order.indexOf(name) : order.length);
    return rank(aName) - rank(bName) || aName.localeCompare(bName, 'ko');
  });
  const values: Record<string, unknown> = current;
  return {
    extraChanges: Math.max(0, sorted.length - 5),
    fields: sorted.slice(0, 5).map((key) => {
      const before = Object.hasOwn(previous, key) ? previous[key] : previous[`${key}Id`];
      const oldValue = formatChangeValue(key, before);
      const newValue = formatChangeValue(key, values[key]);
      return {
        name: linearText(labels.get(key) ?? key, 100) || '기타',
        value: oldValue && newValue ? `${oldValue} → ${newValue}` : '변경',
      };
    }),
  };
};

// Linear 이벤트를 큐에 저장할 최소 메시지로 변환합니다.
const toLinearMessage = (input: unknown): LinearMessageV1 | undefined => {
  const header = headerSchema.parse(input);
  if (
    !(header.type === 'Issue' && ['create', 'update', 'remove'].includes(header.action)) &&
    !(header.type === 'Comment' && header.action === 'create')
  ) {
    return undefined;
  }
  const payload = payloadSchema.parse(input);
  const actor = payload.actor?.name ?? payload.actor?.service;
  const common = {
    source: 'linear',
    version: 1,
    traceId: crypto.randomUUID(),
    url: payload.url,
    occurredAt: payload.createdAt ?? undefined,
  };
  if (payload.type === 'Issue') {
    const issue = issueSchema.parse(payload.data);
    const fields = ['state', 'assignee', 'priority'].flatMap((key) => {
      const values: Record<string, unknown> = issue;
      const value = formatChangeValue(key, values[key]);
      return value && values[key] !== null ? [{ name: labels.get(key) ?? key, value }] : [];
    });
    const changes =
      payload.action === 'update'
        ? formatIssueChanges(payload.updatedFrom ?? {}, issue)
        : { fields: payload.action === 'create' ? fields : [], extraChanges: 0 };
    return linearMessageSchema.parse({
      ...common,
      ...changes,
      kind: payload.action,
      title: linearText(`${issue.identifier} · ${issue.title}`, 256),
      preview:
        payload.action === 'create' && issue.description
          ? linearText(issue.description, 300)
          : undefined,
      author: actor ? linearText(actor, 100) : undefined,
    });
  }
  const comment = commentSchema.parse(payload.data);
  if (!comment.issueId && !comment.issue) {
    return undefined;
  }
  const title = comment.issue
    ? [comment.issue.identifier, comment.issue.title].filter(Boolean).join(' · ')
    : (/\/issue\/([A-Z][A-Z0-9]*-\d+)/i.exec(payload.url)?.[1] ?? '이슈 댓글');
  const author = actor ?? comment.user?.name;
  return linearMessageSchema.parse({
    ...common,
    kind: 'comment',
    title: linearText(title, 256),
    preview: linearText(comment.body, 500),
    author: author ? linearText(author, 100) : undefined,
    fields: [],
    extraChanges: 0,
  });
};

// 설정·입력·보관 실패를 구분하고 큐 저장이 끝난 뒤에만 Linear에 성공을 반환합니다.
export async function receiveLinear(
  request: Request,
  secret: string | undefined,
  queue: { send(message: LinearMessageV1): Promise<void> } | undefined,
): Promise<Response> {
  if (!secret || !queue) {
    return new Response(null, { status: 503 });
  }
  try {
    const input: unknown = new LinearWebhookClient(secret).parseData(
      Buffer.from(await request.arrayBuffer()),
      request.headers.get('linear-signature') ?? '',
    );
    const message = toLinearMessage(input);
    if (!message) {
      return new Response(null, { status: 200 });
    }
    return await queue.send(message).then(
      () => new Response(null, { status: 200 }),
      () => new Response(null, { status: 503 }),
    );
  } catch {
    return new Response(null, { status: 400 });
  }
}
