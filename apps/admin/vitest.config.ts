import { vanillaExtractPlugin } from '@vanilla-extract/vite-plugin';
import react from '@vitejs/plugin-react';
import { defaultExclude, defineConfig } from 'vitest/config';

const unitPattern = '**/*.unit.test.ts';

export default defineConfig({
  // 실제 앱과 같은 Compiler 변환을 거쳐 상태 변경과 렌더링을 검증합니다.
  plugins: [vanillaExtractPlugin(), react({ compiler: true })],
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    projects: [
      {
        test: {
          name: 'unit',
          include: [unitPattern],
          environment: 'node',
        },
      },
      {
        test: {
          name: 'integration',
          exclude: [...defaultExclude, unitPattern],
          environment: 'happy-dom',
          setupFiles: ['./vitest.setup.ts'],
        },
      },
    ],
    env: {
      VITE_API_BASE_URL: 'https://vko4mtd7l4.execute-api.ap-northeast-2.amazonaws.com',
    },

    // 라우터·오버레이 UI 테스트가 공유 개발 환경의 과도한 worker 경합으로 timeout 나지 않도록 제한한다.
    maxWorkers: 4,
    testTimeout: 10_000,
    server: { deps: { inline: ['@seed-design/react', '@seed-design/css'] } },
  },
});
