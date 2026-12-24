import '@/app/monitoring/initialize';

import { configureApiBaseUrl } from '@yapp-plus/api/setup';

import '@seed-design/css/base.css';
import '@seed-design/css/recipes/app-bar.css';
import '@seed-design/css/recipes/app-bar-main.css';
import '@seed-design/css/recipes/app-screen.css';
import '@yapp-plus/ui/styles';
import './styles.css';
import { ProgressCircle, VStack } from '@seed-design/react';
import { useQueryClient } from '@tanstack/react-query';
import { Suspense, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Providers } from '@/app/providers';
import { initializeAnalytics } from '@/app/analytics';
import { AppErrorBoundary } from '@/app/app-error-boundary';
import { NativeAuthSessionProvider } from '@/features/auth';
import { TeamAttendancePhotoDraftProvider } from '@/pages/team-attendance-upload';
import { createStackflowApp } from './stack';
import { detectPlatform, getReducedMotionPreference } from './platform';
import { env } from './env';

const root = document.getElementById('root');

if (!root) {
  throw new Error('YAPP+ 웹 앱의 root 요소를 찾을 수 없습니다.');
}

initializeAnalytics();

const initialContext = {
  platform: detectPlatform(),
  reducedMotion: getReducedMotionPreference(),
};
function App() {
  const queryClient = useQueryClient();
  const [{ Stack }] = useState(() =>
    createStackflowApp({ reducedMotion: initialContext.reducedMotion, queryClient }),
  );

  return (
    <Suspense
      fallback={
        <>
          <title>YAPP+</title>
          <VStack minHeight="100dvh" align="center" justify="center">
            <ProgressCircle.Root size="40" tone="neutral" aria-label="로그인 상태 확인 중">
              <ProgressCircle.Track />
              <ProgressCircle.Range />
            </ProgressCircle.Root>
          </VStack>
        </>
      }
    >
      <NativeAuthSessionProvider>
        <TeamAttendancePhotoDraftProvider>
          <Stack initialContext={initialContext} />
        </TeamAttendancePhotoDraftProvider>
      </NativeAuthSessionProvider>
    </Suspense>
  );
}

configureApiBaseUrl(env.VITE_API_BASE_URL);

createRoot(root).render(
  <AppErrorBoundary>
    <Providers>
      <App />
    </Providers>
  </AppErrorBoundary>,
);
