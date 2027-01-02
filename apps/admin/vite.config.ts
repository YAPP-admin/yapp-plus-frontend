import { sentryTanstackStart } from '@sentry/tanstackstart-react/vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import { vanillaExtractPlugin } from '@vanilla-extract/vite-plugin';
import react from '@vitejs/plugin-react';
import { nitro } from 'nitro/vite';
import { defineConfig, loadEnv } from 'vite';

const IS_CLOUDFLARE = process.env.NITRO_PRESET === 'cloudflare_module';

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_SENTRY_');
  const enabled = process.env.VERCEL_ENV !== 'preview' && env.VITE_SENTRY_ENABLED === 'true';

  if (
    enabled &&
    (!env.VITE_SENTRY_ADMIN_DSN || !env.VITE_SENTRY_RELEASE || !process.env.SENTRY_AUTH_TOKEN)
  ) {
    throw new Error('Sentry를 활성화한 관리자 빌드에는 DSN·release·업로드 토큰이 필요합니다.');
  }

  return {
    // SEED의 recipe CSS를 서버에서도 Vite가 처리합니다.
    ssr: { noExternal: ['@seed-design/react', '@seed-design/css'] },
    server: {
      port: 3001,
    },
    define: {
      SENTRY_CLOUDFLARE_BUILD: JSON.stringify(IS_CLOUDFLARE),
      'import.meta.env.ADMIN_DEV_DEPLOYMENT': JSON.stringify(command === 'build' && IS_CLOUDFLARE),
      'import.meta.env.VITE_SENTRY_ENABLED': JSON.stringify(String(enabled)),
    },
    resolve: {
      tsconfigPaths: true,
    },
    plugins: [
      // 공식 플러그인이 두 preset의 원본 map 생성·업로드·삭제를 처리합니다.
      sentryTanstackStart({
        autoInstrumentMiddleware: false,

        // 업로드 오류를 로그로만 남기지 않고 배포를 중단합니다.
        errorHandler(error) {
          throw error;
        },
        org: 'yapp-0k',
        project: 'yapp-plus-admin',
        sourcemaps: { disable: !enabled },
        release: {
          name: env.VITE_SENTRY_RELEASE,
          create: false,
          finalize: false,
          inject: false,

          // 릴리스 생성 없이 Vercel 환경에서 배포·커밋 기록만 자동 생성하지 않습니다.
          setCommits: false,
          deploy: false,
        },
        telemetry: false,
      }),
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
  };
});
