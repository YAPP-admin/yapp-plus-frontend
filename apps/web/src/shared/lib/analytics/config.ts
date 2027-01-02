/** 운영 배포 설정만 검증하며 누락·오설정은 분석 수집을 비활성화합니다. */
import { z } from 'zod';

const flag = z.enum(['true', 'false']).optional();
const environmentSchema = z.object({
  MODE: z.literal('production'),
  DEV: z.literal(false),
  VERCEL_ENV: z.literal('production'),
  VITE_POSTHOG_ENABLED: z.literal('true'),
  VITE_POSTHOG_KEY: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_-]+$/),
  VITE_POSTHOG_HOST: z.literal('https://us.i.posthog.com'),
  VITE_API_BASE_URL: z.literal('https://44nk4mnqi7.execute-api.ap-northeast-2.amazonaws.com'),
  VITE_API_MOCKING: flag,
  VITE_STATIC_CONTENT: flag,
});

/** 운영 프로젝트의 공개 수집 설정입니다. 관리·업로드용 비밀 키는 넣지 않습니다. */
export type AnalyticsConfig = { key: string; host: string; environment: 'production' };

/** 운영 Vercel·운영 API 조합만 허용합니다. WebView 여부는 초기화 진입점에서 확인합니다. */
export function readAnalyticsConfig(environment: Record<string, unknown>): AnalyticsConfig | null {
  const result = environmentSchema.safeParse(environment);

  if (!result.success) {
    return null;
  }
  const env = result.data;

  if (env.VITE_API_MOCKING === 'true' || env.VITE_STATIC_CONTENT === 'true') {
    return null;
  }

  return { key: env.VITE_POSTHOG_KEY, host: env.VITE_POSTHOG_HOST, environment: 'production' };
}
