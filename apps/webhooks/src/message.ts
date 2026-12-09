// Sentry 알림의 정규화된 내부 큐 계약을 정의합니다.
import { z } from 'zod';

export const sentryAlertMessageSchema = z.object({
  version: z.literal(1),
  traceId: z.string().min(1),
  project: z.enum(['yapp-plus-web', 'yapp-plus-admin', 'yapp-plus-mobile']),
  environment: z.enum(['development', 'production']),
  eventId: z.string().min(1),
  issueId: z.string().min(1),
  title: z.string().min(1),
  rule: z.string().min(1),
  url: z.url(),
  release: z.string().optional(),
  occurredAt: z.string().optional(),
  screen: z.string().optional(),
  endpoint: z.string().optional(),
  method: z.string().optional(),
  status: z.string().optional(),
  errorType: z.string().optional(),
  location: z.string().optional(),
});

// 큐의 버전 1 메시지는 사용자 정보나 원본 이벤트를 포함하지 않습니다.
export type SentryAlertMessageV1 = z.infer<typeof sentryAlertMessageSchema>;
