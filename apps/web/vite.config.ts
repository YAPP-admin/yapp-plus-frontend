import { seedDesignPlugin } from '@seed-design/vite-plugin';
import { vanillaExtractPlugin } from '@vanilla-extract/vite-plugin';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import { moimPreviewEnabled } from './moim-preview-config';

const webSourcePath = fileURLToPath(new URL('./src', import.meta.url));
const stackflowRoot = fileURLToPath(new URL('./stackflow', import.meta.url));
const publicPath = fileURLToPath(new URL('./public', import.meta.url));
const outputPath = fileURLToPath(new URL('./dist', import.meta.url));

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, fileURLToPath(new URL('.', import.meta.url)), 'VITE_SENTRY_');

  // Vercel에 남아 있는 프로젝트 환경 값이 Preview 수집을 켜지 못하게 합니다.
  const enabled = process.env.VERCEL_ENV !== 'preview' && env.VITE_SENTRY_ENABLED === 'true';

  if (enabled && (!env.VITE_SENTRY_WEB_DSN || !env.VITE_SENTRY_RELEASE)) {
    throw new Error('Sentry를 활성화한 웹 빌드에는 DSN과 release가 필요합니다.');
  }

  return {
    define: {
      // PostHog의 운영 WebView 수집 조건을 기존과 같이 유지합니다.
      'import.meta.env.VERCEL_ENV': JSON.stringify(process.env.VERCEL_ENV ?? 'development'),
      'import.meta.env.VITE_SENTRY_ENABLED': JSON.stringify(String(enabled)),
      MOIM_PREVIEW_BUILD_ENABLED: JSON.stringify(
        moimPreviewEnabled(process.env.VITE_ENABLE_MOIM_PREVIEW, process.env.VERCEL_ENV),
      ),
    },
    root: stackflowRoot,
    envDir: fileURLToPath(new URL('.', import.meta.url)),
    publicDir: publicPath,
    resolve: {
      alias: {
        '@': webSourcePath,
      },
    },
    plugins: [
      vanillaExtractPlugin(),
      react({ compiler: true }),
      seedDesignPlugin({ colorMode: 'system' }),
    ],
    build: {
      manifest: process.env.WEB_BUNDLE_REPORT === 'true',
      sourcemap: enabled ? 'hidden' : false,
      emptyOutDir: true,
      outDir: outputPath,
    },
  };
});
