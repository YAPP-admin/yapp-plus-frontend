import { useScreenExposure } from '@/shared/lib/analytics/use-screen-exposure';
import { Box, Grid } from '@seed-design/react';
import type { FallbackProps } from 'react-error-boundary';
/** 정산 등록의 명단 단계입니다. 조회 실패 복구와 페이지 수명의 선택 초안을 연결합니다. */
import { Suspense, useId, type ReactNode } from 'react';
import { useSuspenseQueries } from '@tanstack/react-query';
import { find3Options, participantsOptions, zUserProfileResponse } from '@yapp-plus/api/generated';
import { IconChevronLeftLine } from '@karrotmarket/react-monochrome-icon';
import { ActionButton, Icon, Text } from '@yapp-plus/ui';
import { BackButton } from '@/app/navigation/back-button';
import { useNativeAuthSession } from '@/features/auth';
import { LocalErrorBoundary } from '@/shared/ui/local-error-boundary';
import { usePhotoPicker } from '@/shared/lib/use-photo-picker';
import { settlementCandidatesSchema } from '../model/settlement-candidates';
import { SettlementRoster } from './settlement-roster';
import { useSettlementSubmission } from '../model/use-settlement-submission';
import { useSettlementForm } from '../model/settlement-form';
import { SettlementFormFields } from './settlement-form';
import * as styles from './settlement-roster.css';

/** 단계 이력은 Activity가 소유하고 폼 값은 페이지에 남깁니다. */
export type SettlementCreateNavigation = {
  step: 'roster' | 'amount';
  onAmountStep: () => void;
  onRosterStep: () => void;
  /** 저장 성공 후 상세 복귀와 안내는 Activity에서 처리합니다. */
  onCreated?: (recipientCount: number) => void;
};

// 같은 Activity 안의 step 전환도 키보드·스크린 리더가 새 제목에서 시작하도록 합니다.
function focusStepHeading(element: HTMLHeadingElement | null) {
  element?.focus();
}

/** 직접 진입은 회식 상세로 복귀합니다. 미제출 선택은 새로고침·페이지 이탈 시 보존하지 않습니다. */
export function SettlementCreatePage({
  diningId,
  ...navigation
}: { diningId: string } & SettlementCreateNavigation) {
  return (
    <Box as="main" className={styles.page}>
      <Grid as="header" className={styles.header}>
        {navigation.step === 'amount' ? (
          <ActionButton
            type="button"
            variant="ghost"
            layout="iconOnly"
            aria-label="뒤로가기"
            onClick={navigation.onRosterStep}
          >
            <Icon svg={<IconChevronLeftLine />} />
          </ActionButton>
        ) : (
          <BackButton
            fallbackActivityName="DiningDetail"
            fallbackActivityParams={{ diningId }}
            iconOnly
          />
        )}

        <Text as="h1" textStyle="t6Bold" key={navigation.step} tabIndex={-1} ref={focusStepHeading}>
          {navigation.step === 'roster' ? '정산할 사람' : '정산하기'}
        </Text>
      </Grid>
      <SettlementCreateQueryBoundary diningId={diningId}>
        <SettlementCreateContent diningId={diningId} {...navigation} />
      </SettlementCreateQueryBoundary>
    </Box>
  );
}

/** URL 입력과 인증을 먼저 확인한 뒤 조회 컴포넌트를 마운트합니다. */
function SettlementCreateQueryBoundary({
  diningId,
  children,
}: {
  diningId: string;
  children: ReactNode;
}) {
  const { phase } = useNativeAuthSession();
  const validId =
    /^\d+$/.test(diningId) && Number.isSafeInteger(Number(diningId)) && Number(diningId) > 0;
  const canQuery =
    phase === 'SIGNED_IN' ||
    (phase === 'BROWSER' && import.meta.env.DEV && import.meta.env.VITE_API_MOCKING === 'true');

  if (!validId) {
    return <Text as="p">뒤풀이를 찾을 수 없어요.</Text>;
  }

  if (!canQuery) {
    return <Text as="p">YAPP+ 앱에 로그인한 후 정산할 수 있어요.</Text>;
  }

  return (
    <LocalErrorBoundary key={diningId} fallbackRender={renderSettlementCreateError}>
      <Suspense fallback={<output>정산 후보를 불러오고 있어요.</output>}>{children}</Suspense>
    </LocalErrorBoundary>
  );
}

function SettlementCreateContent({
  diningId,
  step,
  onAmountStep,
  onRosterStep,
  onCreated,
}: { diningId: string } & SettlementCreateNavigation) {
  const { apiOptions } = useNativeAuthSession();
  const formId = useId();
  const submission = useSettlementSubmission(Number(diningId), apiOptions);
  const draft = useSettlementForm(async (values) => {
    const saved = await submission.submit(
      {
        bank: values.bank,
        accountNumber: values.accountNumber,
        accountHolder: values.accountHolder,
        totalAmount: Number(values.totalAmount),
        perPersonAmount: Number(values.chargeAmount),
        recipientIds: values.recipientIds,
      },
      values.proofs,
    );
    if (saved) {
      onCreated?.(values.recipientIds.length);
    }
  });

  const photo = usePhotoPicker((files) => {
    draft.form.setFieldValue('proofs', (proofs) => [
      ...proofs,
      ...files.map((file) => ({ id: crypto.randomUUID(), file, status: 'pending' as const })),
    ]);
  });

  // 현재는 첫 응답을 전체 후보로 간주합니다. 전체 조회 파라미터가 확정되면 이 요청에서 반영합니다.
  const [candidates, profile] = useSuspenseQueries({
    queries: [
      {
        ...participantsOptions({ ...apiOptions, path: { afterpartyId: Number(diningId) } }),
        select: (data: unknown) => settlementCandidatesSchema.parse(data),
      },
      { ...find3Options(apiOptions), select: (data: unknown) => zUserProfileResponse.parse(data) },
    ],
  });

  useScreenExposure({
    name: 'settlement_create_started',
    properties: { dining_id: diningId },
  });

  return (
    <draft.form.Subscribe
      selector={(state) => ({
        selectedIds: state.values.recipientIds,
        pending: state.isSubmitting,
        invalid: state.submissionAttempts > 0 && !state.isValid,
      })}
    >
      {({ selectedIds, pending, invalid }) => (
        <>
          {step === 'roster' ? (
            <SettlementRoster
              candidates={candidates.data.items}
              self={profile.data}
              selectedIds={selectedIds}
              onSelectionChange={draft.changeRecipients}
            />
          ) : (
            <SettlementFormFields
              formId={formId}
              disabled={pending || submission.uncertain}
              draft={draft}
              photo={photo}
              memberNames={[
                '나',
                ...candidates.data.items
                  .filter((candidate) => selectedIds.includes(candidate.recipientId))
                  .map((candidate) => candidate.name),
              ]}
              onEditRoster={onRosterStep}
            />
          )}

          <footer className={styles.footer}>
            {step === 'roster' ? (
              <>
                {selectedIds.length === 0 && (
                  <Text as="p" textStyle="t3Regular" color="fg.neutralSubtle">
                    본인 외에 한 명 이상 선택해 주세요.
                  </Text>
                )}
                <ActionButton
                  size="large"
                  variant="brandSolid"
                  disabled={selectedIds.length === 0}
                  onClick={onAmountStep}
                >
                  다음
                </ActionButton>
              </>
            ) : (
              <>
                {(submission.error !== null || invalid) && (
                  <Text as="p" role="alert" textStyle="t3Regular" color="fg.critical">
                    {submission.error ?? '은행·계좌·예금주와 0원보다 큰 금액을 확인해 주세요.'}
                  </Text>
                )}
                <ActionButton
                  type="submit"
                  form={formId}
                  size="large"
                  variant="brandSolid"
                  disabled={pending || photo.isPending || submission.uncertain}
                >
                  {pending ? '정산 요청 중…' : `정산 요청하기 (${selectedIds.length}명)`}
                </ActionButton>
              </>
            )}
          </footer>
        </>
      )}
    </draft.form.Subscribe>
  );
}

function renderSettlementCreateError({ resetErrorBoundary }: FallbackProps) {
  return (
    <Box className={styles.body} role="alert">
      <Text as="p">정산 후보를 불러오지 못했어요.</Text>
      <ActionButton onClick={resetErrorBoundary}>다시 시도</ActionButton>
    </Box>
  );
}
