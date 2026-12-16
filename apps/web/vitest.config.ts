import { vanillaExtractPlugin } from '@vanilla-extract/vite-plugin';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  define: {
    MOIM_PREVIEW_BUILD_ENABLED: JSON.stringify(process.env.VITE_ENABLE_MOIM_PREVIEW === 'true'),
  },
  plugins: [
    vanillaExtractPlugin(),
    // 마이페이지 오류 화면은 운영과 같은 Compiler 변환으로 Hook 회귀를 검증합니다.
    react({ include: /\/src\/pages\/my\/.*\.tsx$/, compiler: true }),
  ],
  // tsconfig의 `@/*` 경로 별칭을 테스트에서도 사용합니다.
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    environment: 'happy-dom',
    server: {
      deps: {
        // SEED 컴포넌트의 recipe CSS를 Vite가 처리합니다.
        inline: [
          '@seed-design/react',
          '@seed-design/css',
          '@seed-design/stackflow',
          '@stackflow/link',
          '@stackflow/react',
        ],
      },
    },
    setupFiles: ['./vitest.setup.ts'],
  },
});
