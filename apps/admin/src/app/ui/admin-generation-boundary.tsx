/** 관리자 기수 조회의 초기화·오류·인증 만료를 작업 영역 바깥에서 처리한다. */
import type { ReactNode } from 'react';
import { CatchBoundary, ClientOnly, Navigate } from '@tanstack/react-router';
import { QueryErrorResetBoundary, useQueryErrorResetBoundary } from '@tanstack/react-query';
import { ActionButton } from '@yapp-plus/ui';
import { AdminGenerationProvider } from '~/features/admin-generation';
import { readAdminAccessToken } from '~/features/login';
import { LogoutButton } from '~/shared/ui/logout-button';

const INITIALIZATION_FALLBACK = <output>관리자 작업 영역을 준비하고 있습니다.</output>;

/** 서버에서는 fallback만 렌더링하고, 클라이언트에서만 인증된 기수 조회를 시작한다. */
export function AdminGenerationBoundary({ children }: { children: ReactNode }) {
  return (
    <ClientOnly fallback={INITIALIZATION_FALLBACK}>
      <AdminGenerationClientBoundary>{children}</AdminGenerationClientBoundary>
    </ClientOnly>
  );
}

function AdminGenerationClientBoundary({ children }: { children: ReactNode }) {
  if (!readAdminAccessToken()) {
    return <Navigate to="/login" replace />;
  }

  return (
    <QueryErrorResetBoundary>
      <CatchBoundary getResetKey={() => 'admin-generation'} errorComponent={AdminGenerationRetry}>
        <AdminGenerationProvider>{children}</AdminGenerationProvider>
      </CatchBoundary>
    </QueryErrorResetBoundary>
  );
}

function AdminGenerationRetry({ reset }: { reset: () => void }) {
  const query = useQueryErrorResetBoundary();

  return (
    <div role="alert">
      <p>관리자 기수 정보를 불러오지 못했습니다.</p>
      <ActionButton
        type="button"
        variant="neutralWeak"
        onClick={() => {
          query.reset();
          reset();
        }}
      >
        다시 시도
      </ActionButton>
      <LogoutButton />
    </div>
  );
}
