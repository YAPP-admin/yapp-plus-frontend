/** 웹 시작에 필요한 공개 환경 변수를 검증합니다. */
import { createEnv } from '@t3-oss/env-core';
import { z } from 'zod';

/** API 주소는 HTTP(S) URL이어야 하며 누락되면 앱 초기화를 중단합니다. */
export const env = createEnv({
  clientPrefix: 'VITE_',
  client: {
    VITE_API_BASE_URL: z.url({ protocol: /^https?$/ }),
  },
  runtimeEnv: import.meta.env,
  onValidationError() {
    throw new Error('VITE_API_BASE_URL에 유효한 HTTP(S) URL을 설정해 주세요.');
  },
});
