import { sentryTanstackStart } from '@sentry/tanstackstart-react/vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import { vanillaExtractPlugin } from '@vanilla-extract/vite-plugin';
import react from '@vitejs/plugin-react';
import { nitro } from 'nitro/vite';
import { defineConfig } from 'vite';

const IS_CLOUDFLARE = process.env.NITRO_PRESET === 'cloudflare_module';

export default defineConfig({
  // SEED의 recipe CSS를 서버에서도 Vite가 처리합니다.
  ssr: { noExternal: ['@seed-design/react', '@seed-design/css'] },
  server: {
    port: 3001,
  },
  define: { SENTRY_CLOUDFLARE_BUILD: JSON.stringify(IS_CLOUDFLARE) },
  resolve: {
    tsconfigPaths: true,
  },
  plugins: [
    // Node는 Nitro 시작 훅을 사용하고 Worker는 요청별 바인딩으로 초기화합니다.
    ...(IS_CLOUDFLARE
      ? []
      : sentryTanstackStart({
          autoInstrumentMiddleware: false,
          sourcemaps: { disable: true },
          release: { create: false, finalize: false, inject: false },
          telemetry: false,
        })),
    vanillaExtractPlugin(),
    tanstackStart({
      srcDirectory: 'src',
      router: {
        routeFileIgnorePattern: '\\.(css|test)\\.',
      },
    }),
    // Oxc의 Rust 기반 React Compiler로 컴포넌트와 훅을 자동 메모이제이션합니다.
    react({ compiler: true }),
    nitro(),
  ],
});
