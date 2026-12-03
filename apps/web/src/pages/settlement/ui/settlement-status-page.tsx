import type { FallbackProps } from 'react-error-boundary';
/** 정산 현황의 URL·인증·오류 경계를 구성합니다. */
import { Suspense } from 'react';
import { Grid, VStack } from '@seed-design/react';
import { ActionButton, Text } from '@yapp-plus/ui';
import { BackButton } from '@/app/navigation/back-button';
import { useNativeAuthSession } from '@/features/auth';
import { LocalErrorBoundary } from '@/shared/ui/local-error-boundary';
import { SettlementStatusSkeleton } from './settlement-status-skeleton';
import { SettlementStatusContent } from './settlement-status-content';
import * as statusStyles from './settlement-status-page.css';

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
      <Grid
        as="header"
        columns="44px 1fr 44px"
        align="center"
        minHeight="54px"
        px="x4"
        className={statusStyles.header}
      >
        <BackButton
          fallbackActivityName="SettlementList"
          fallbackActivityParams={{ tab: 'receive' }}
          iconOnly
        />
        <Text as="h1" textStyle="t6Bold">
          정산 현황
        </Text>
      </Grid>
      {!validIds && <Text as="p">정산을 찾을 수 없어요.</Text>}
      {validIds && !canQuery && <Text as="p">YAPP+ 앱에 로그인한 후 정산을 확인할 수 있어요.</Text>}
      {validIds && canQuery && (
        <LocalErrorBoundary
          key={`${diningId}:${settlementId}`}
          fallbackRender={renderSettlementStatusError}
        >
          <Suspense fallback={<SettlementStatusSkeleton />}>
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

function renderSettlementStatusError({ resetErrorBoundary }: FallbackProps) {
  return (
    <VStack gap="x3" p="x5" role="alert">
      <Text as="p">정산 현황을 불러오지 못했어요. 정산자만 확인할 수 있어요.</Text>
      <ActionButton onClick={resetErrorBoundary}>다시 시도</ActionButton>
    </VStack>
  );
}
