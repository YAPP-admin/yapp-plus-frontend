import type { FallbackProps } from 'react-error-boundary';
/** URL·인증·조회 경계를 구성하고 수정 폼의 수명은 하위 컴포넌트에 맡깁니다. */
import { Suspense } from 'react';
import { Grid, VStack, Skeleton, VisuallyHidden } from '@seed-design/react';
import { IconChevronLeftLine } from '@karrotmarket/react-monochrome-icon';
import { ActionButton, Icon, Text } from '@yapp-plus/ui';
import { BackButton } from '@/app/navigation/back-button';
import { useNativeAuthSession } from '@/features/auth';
import { LocalErrorBoundary } from '@/shared/ui/local-error-boundary';
import { SettlementEditForm } from './settlement-edit-form';
import { stepBackButton } from './settlement-roster.css';

/** URL과 인증을 검증하고 최초 상세 응답을 수정 폼에 전달합니다. 재조회로 입력을 덮어쓰지 않습니다. */
export function SettlementEditPage({
  diningId,
  settlementId,
  step,
  onRosterStep,
  onAmountStep,
  onSaved,
}: {
  diningId: string;
  settlementId: string;
  step: 'roster' | 'amount';
  onRosterStep: () => void;
  onAmountStep: () => void;
  onSaved: () => void;
}) {
  const { phase } = useNativeAuthSession();
  const valid = [diningId, settlementId].every(
    (id) => /^\d+$/.test(id) && Number.isSafeInteger(Number(id)) && Number(id) > 0,
  );
  const allowed =
    phase === 'SIGNED_IN' ||
    (phase === 'BROWSER' && import.meta.env.DEV && import.meta.env.VITE_API_MOCKING === 'true');
  return (
    <VStack as="main" minWidth="0" minHeight="100%" bg="bg.layerDefault">
      <Grid
        as="header"
        columns="44px 1fr 44px"
        align="center"
        minHeight="54px"
        px="x4"
        style={{ textAlign: 'center' }}
      >
        {step === 'roster' ? (
          <ActionButton
            type="button"
            className={stepBackButton}
            variant="ghost"
            layout="iconOnly"
            aria-label="뒤로가기"
            onClick={onAmountStep}
          >
            <Icon svg={<IconChevronLeftLine />} />
          </ActionButton>
        ) : (
          <BackButton
            fallbackActivityName="SettlementStatus"
            fallbackActivityParams={{ diningId, settlementId }}
            iconOnly
          />
        )}
        <Text as="h1" textStyle="t6Bold" key={step} tabIndex={-1} ref={(node) => node?.focus()}>
          {step === 'roster' ? '정산할 사람' : '정산 수정'}
        </Text>
      </Grid>
      {!valid && <Text as="p">정산을 찾을 수 없어요.</Text>}
      {valid && !allowed && <Text as="p">YAPP+ 앱에 로그인한 후 정산을 수정할 수 있어요.</Text>}
      {valid && allowed && (
        <LocalErrorBoundary
          key={`${diningId}:${settlementId}`}
          fallbackRender={renderSettlementEditError}
        >
          <Suspense
            fallback={
              <VStack gap="x3" pt="x3_5" px="x4" pb="x6">
                <VisuallyHidden asChild>
                  <output>정산을 불러오고 있어요.</output>
                </VisuallyHidden>
                <Skeleton width="full" height="320px" radius="8" />
              </VStack>
            }
          >
            <SettlementEditForm
              diningId={Number(diningId)}
              settlementId={Number(settlementId)}
              step={step}
              onRosterStep={onRosterStep}
              onAmountStep={onAmountStep}
              onSaved={onSaved}
            />
          </Suspense>
        </LocalErrorBoundary>
      )}
    </VStack>
  );
}

function renderSettlementEditError({ resetErrorBoundary }: FallbackProps) {
  return (
    <VStack role="alert" gap="x3" pt="x3_5" px="x4" pb="x6">
      <Text as="p">수정할 정산을 불러오지 못했어요. 정산자만 수정할 수 있어요.</Text>
      <ActionButton onClick={resetErrorBoundary}>다시 시도</ActionButton>
    </VStack>
  );
}
