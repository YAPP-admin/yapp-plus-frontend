/** Provider 바깥에서 최종 오류를 보고하고 새로고침·홈 복구를 제공합니다. */
import { type ReactNode } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { ErrorState } from '@/shared/ui/error-state';
import { reportWebError } from './monitoring';

function reloadPage() {
  window.location.reload();
}

function AppErrorFallback() {
  return (
    <ErrorState
      variant="page"
      titleAs="h1"
      onRetry={reloadPage}
      retryLabel="새로고침"
      secondaryAction={{ label: '홈으로 이동', href: '/' }}
    />
  );
}

export function AppErrorBoundary({ children }: { children: ReactNode }) {
  return (
    <ErrorBoundary FallbackComponent={AppErrorFallback} onError={reportWebError}>
      {children}
    </ErrorBoundary>
  );
}
