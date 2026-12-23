/** 정산 현황의 URL·인증·오류 경계를 구성합니다. */
import type { FallbackProps } from 'react-error-boundary';
import { Suspense } from 'react';
import { VStack } from '@seed-design/react';
import { ApiError } from '@yapp-plus/api';
import { Text } from '@yapp-plus/ui';
import { useNativeAuthSession } from '@/features/auth';
import { LocalErrorBoundary } from '@/shared/ui/local-error-boundary';
import { ErrorState } from '@/shared/ui/error-state';
import { SettlementStatusSkeleton } from './settlement-status-skeleton';
import { SettlementStatusContent } from './settlement-status-content';
import { SettlementStatusHeader } from './settlement-status-header';

/** 두 URL ID가 유효하고 로그인된 경우에만 조회하며 권한 판단은 서버 응답을 따릅니다. */
export function SettlementStatusPage({
  diningId,
  settlementId,
}: {
  diningId: string;
  settlementId: string;
}) {
  const { phase } = useNativeAuthSession();
  const validIds = [diningId, settlementId].every(
    (id) => /^\d+$/.test(id) && Number.isSafeInteger(Number(id)) && Number(id) > 0,
  );
  const canQuery =
    phase === 'SIGNED_IN' ||
    (phase === 'BROWSER' && import.meta.env.DEV && import.meta.env.VITE_API_MOCKING === 'true');

  return (
    <VStack as="main" width="full" maxWidth="480px" mx="auto" minHeight="100%" bg="bg.layerDefault">
      {(!validIds || !canQuery) && <SettlementStatusHeader />}
      {!validIds && <Text as="p">정산을 찾을 수 없어요.</Text>}
      {validIds && !canQuery && <Text as="p">YAPP+ 앱에 로그인한 후 정산을 확인할 수 있어요.</Text>}
      {validIds && canQuery && (
        <LocalErrorBoundary
          key={`${diningId}:${settlementId}`}
          fallbackRender={renderSettlementStatusError}
        >
          <Suspense
            fallback={
              <>
                <SettlementStatusHeader />
                <SettlementStatusSkeleton />
              </>
            }
          >
            <SettlementStatusContent
              diningId={Number(diningId)}
              settlementId={Number(settlementId)}
            />
          </Suspense>
        </LocalErrorBoundary>
      )}
    </VStack>
  );
}

function renderSettlementStatusError({ error, resetErrorBoundary }: FallbackProps) {
  return (
    <>
      <SettlementStatusHeader />
      <ErrorState
        variant="page"
        title="정산 현황을 불러오지 못했어요."
        description={
          error instanceof ApiError && error.status === 403
            ? '정산자만 확인할 수 있어요.'
            : '잠시 후 다시 시도해 주세요.'
        }
        onRetry={resetErrorBoundary}
      />
    </>
  );
}
