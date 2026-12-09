// Sentry가 서명한 원본 요청을 검증하고 큐에 저장할 알림으로 변환합니다.
import { z } from 'zod';

import { extractDiagnostics } from './diagnostics';
import type { SentryAlertMessageV1 } from './message';

const PROJECTS = new Map<number, SentryAlertMessageV1['project']>([
  [4512535891476480, 'yapp-plus-admin'],
  [4512535891607552, 'yapp-plus-mobile'],
  [4512535891542016, 'yapp-plus-web'],
]);

const sentryWebUrlSchema = z.url().transform((value, context) => {
  const url = new URL(value);
  const valid =
    url.protocol === 'https:' &&
    ['sentry.io', 'yapp-0k.sentry.io'].includes(url.hostname) &&
    !url.username &&
    !url.password &&
    !url.port;

  if (!valid) {
    context.addIssue({ code: 'custom', message: '허용하지 않는 Sentry URL입니다.' });
    return z.NEVER;
  }

  url.search = '';
  url.hash = '';
  return url.toString();
});

const eventSchema = z.object({
  event_id: z.string().min(1),
  issue_id: z.string().min(1),
  project: z.number().int().safe(),
  title: z.string().min(1),
  web_url: z.url(),
  tags: z.array(z.tuple([z.string(), z.string()])).optional(),
  release: z.string().nullish(),
  datetime: z.string().nullish(),
  exception: z.unknown().optional(),
});

const actionSchema = z.object({ action: z.string() });
const payloadSchema = z.object({
  action: z.literal('triggered'),
  data: z.object({ event: eventSchema, triggered_rule: z.string().min(1) }),
});

// 서명은 원본 바이트로 검증하며 JSON을 다시 직렬화하지 않습니다.
async function verifySignature(
  body: ArrayBuffer,
  signature: string,
  secret: string,
): Promise<boolean> {
  if (!/^[a-f0-9]{64}$/i.test(signature)) {
    return false;
  }
  const bytes = Uint8Array.from(signature.match(/../g) ?? [], (hex) => Number.parseInt(hex, 16));
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify'],
  );
  return crypto.subtle.verify('HMAC', key, bytes, body);
}

type AlertResult =
  | { kind: 'invalid' }
  | { kind: 'ignored' }
  | { kind: 'accepted'; message: SentryAlertMessageV1 };

function parseSentryAlert(body: ArrayBuffer, resource: string | null): AlertResult {
  let input: unknown;
  try {
    input = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(body));
  } catch {
    return { kind: 'invalid' };
  }

  if (resource !== 'event_alert') {
    return { kind: 'ignored' };
  }

  const action = actionSchema.safeParse(input);
  if (!action.success) {
    return { kind: 'invalid' };
  }
  if (action.data.action !== 'triggered') {
    return { kind: 'ignored' };
  }

  const payload = payloadSchema.safeParse(input);
  if (!payload.success) {
    return { kind: 'invalid' };
  }

  const { event, triggered_rule: rule } = payload.data.data;
  const project = PROJECTS.get(event.project);
  const environment = event.tags?.find(([key]) => key === 'environment')?.[1];
  if (!project || (environment !== 'development' && environment !== 'production')) {
    return { kind: 'ignored' };
  }

  const url = sentryWebUrlSchema.safeParse(event.web_url);
  if (!url.success) {
    return { kind: 'invalid' };
  }

  return {
    kind: 'accepted',
    message: {
      version: 1,
      traceId: crypto.randomUUID(),
      project,
      environment,
      eventId: event.event_id,
      issueId: event.issue_id,
      title: event.title,
      rule,
      url: url.data,
      ...extractDiagnostics(event.tags, event.exception),
      ...(event.release ? { release: event.release } : {}),
      ...(event.datetime ? { occurredAt: event.datetime } : {}),
    },
  };
}

// 서명된 요청만 처리하고 큐 저장이 완료된 뒤에만 성공을 반환합니다.
export async function receiveSentryAlert(
  request: Request,
  secret: string | undefined,
  queue: { send(message: SentryAlertMessageV1): Promise<void> } | undefined,
): Promise<Response> {
  const contentType = request.headers.get('content-type')?.split(';', 1)[0]?.trim().toLowerCase();
  if (contentType !== 'application/json') {
    return new Response(null, { status: 415 });
  }
  if (!secret) {
    return new Response(null, { status: 500 });
  }
  const signature = request.headers.get('sentry-hook-signature');
  if (!signature) {
    return new Response(null, { status: 401 });
  }

  const body = await request.arrayBuffer();
  if (!(await verifySignature(body, signature, secret))) {
    return new Response(null, { status: 401 });
  }

  const alert = parseSentryAlert(body, request.headers.get('sentry-hook-resource'));
  if (alert.kind === 'invalid') {
    return new Response(null, { status: 400 });
  }
  if (alert.kind === 'ignored') {
    return new Response(null, { status: 204 });
  }
  if (!queue) {
    return new Response(null, { status: 500 });
  }

  try {
    await queue.send(alert.message);
    return new Response(null, { status: 202 });
  } catch {
    return new Response(null, { status: 500 });
  }
}
