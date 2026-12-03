import { seedDesignPlugin } from '@seed-design/vite-plugin';
import { vanillaExtractPlugin } from '@vanilla-extract/vite-plugin';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const webSourcePath = fileURLToPath(new URL('./src', import.meta.url));
const stackflowRoot = fileURLToPath(new URL('./stackflow', import.meta.url));
const publicPath = fileURLToPath(new URL('./public', import.meta.url));
const outputPath = fileURLToPath(new URL('./dist', import.meta.url));

export default defineConfig({
  root: stackflowRoot,
  envDir: fileURLToPath(new URL('.', import.meta.url)),
  publicDir: publicPath,
  // Vercel 빌드의 환경만 공개해 로컬·Preview가 운영 분석 프로젝트로 수집되지 않게 합니다.
  define: {
    'import.meta.env.VERCEL_ENV': JSON.stringify(process.env.VERCEL_ENV ?? 'development'),
  },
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
    emptyOutDir: true,
    outDir: outputPath,
  },
});
