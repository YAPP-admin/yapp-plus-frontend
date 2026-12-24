/** 관리자 실행에 필수인 공개 환경 변수를 앱 초기화 전에 검증합니다. */
import { createEnv } from '@t3-oss/env-core';
import { z } from 'zod';

export const env = createEnv({
  clientPrefix: 'VITE_',
  client: {
    VITE_API_BASE_URL: z.url({ protocol: /^https?$/ }),
  },
  runtimeEnv: import.meta.env,
  onValidationError: () => {
    throw new Error('VITE_API_BASE_URL에 유효한 HTTP(S) URL을 설정해 주세요.');
  },
});
