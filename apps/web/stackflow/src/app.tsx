/** 준비된 Stackflow를 인증과 출석 사진 초안의 React Provider 안에서 렌더링합니다. */
import { ProgressCircle, VStack } from '@seed-design/react';
import { useQueryClient } from '@tanstack/react-query';
import { Suspense } from 'react';
import { NativeAuthSessionProvider } from '@/features/auth';
import { TeamAttendancePhotoDraftProvider } from '@/pages/team-attendance-upload';
import type { StackflowInitialContext } from './platform';
import type { createStackflowApp } from './stack';

/** 상위 QueryClientProvider의 캐시를 Stackflow 인증 가드에 전달합니다. */
export function App({
  Stack,
  initialContext,
}: {
  Stack: ReturnType<typeof createStackflowApp>['Stack'];
  initialContext: StackflowInitialContext;
}) {
  const queryClient = useQueryClient();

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
          <Stack initialContext={{ ...initialContext, queryClient }} />
        </TeamAttendancePhotoDraftProvider>
      </NativeAuthSessionProvider>
    </Suspense>
  );
}
