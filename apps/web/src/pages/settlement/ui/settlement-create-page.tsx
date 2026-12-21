/** 정산 등록의 명단 단계입니다. 조회 실패 복구와 페이지 수명의 선택 초안을 연결합니다. */
import { Box, Grid } from '@seed-design/react';
import type { FallbackProps } from 'react-error-boundary';
import { Fragment, Suspense, useId, useState, type ReactNode } from 'react';
import { useSuspenseQueries } from '@tanstack/react-query';
import { find3Options, list4Options, participants1Options } from '@yapp-plus/api/generated';
import { IconChevronLeftLine } from '@karrotmarket/react-monochrome-icon';
import { ActionButton, Icon, Text } from '@yapp-plus/ui';
import { BackButton } from '@/app/navigation/back-button';
import { useNativeAuthSession } from '@/features/auth';
import { LocalErrorBoundary } from '@/shared/ui/local-error-boundary';
import { ErrorState } from '@/shared/ui/error-state';
import { usePhotoPicker } from '@/shared/lib/use-photo-picker';
import { isSettlementVotingOpen } from '../model/settlement-voting-error';
import { settlementCandidatesSchema } from '../model/settlement-candidates';
import { SettlementRoster, type RosterFilter } from './settlement-roster';
import { useSettlementSubmission } from '../model/use-settlement-submission';
import {
  useSettlementDraftAnalytics,
  useSettlementStep,
} from '../model/use-settlement-draft-analytics';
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
            className={styles.stepBackButton}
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

  return <Fragment key={diningId}>{children}</Fragment>;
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
  const [rosterFilter, setRosterFilter] = useState<RosterFilter>({ search: '', filter: '전체' });
  const [generationId, setGenerationId] = useState<number | null>(null);
  const submission = useSettlementSubmission(Number(diningId), apiOptions);
  const analytics = useSettlementDraftAnalytics(Number(diningId), false);
  const draft = useSettlementForm(async (values) => {
    const saved = await submission.submit(
      {
        bank: values.bank,
        accountNumber: values.accountNumber,
        accountHolder: values.accountHolder,
        totalAmount: Number(values.totalAmount),
        perPersonAmount: Number(values.chargeAmount),
        recipientUserIds: values.recipientUserIds,
      },
      values.proofs,
    );
    if (saved) {
      analytics.markSaved();
      onCreated?.(values.recipientUserIds.length);
    }
  });

  const photo = usePhotoPicker((files) => {
    draft.form.setFieldValue('proofs', (proofs) => [
      ...proofs,
      ...files.map((file) => ({ id: crypto.randomUUID(), file, status: 'pending' as const })),
    ]);
  });

  return (
    <LocalErrorBoundary fallbackRender={renderSettlementCreateError}>
      <Suspense fallback={<output>정산 후보를 불러오고 있어요.</output>}>
        <SettlementCreateView
          diningId={diningId}
          step={step}
          onAmountStep={onAmountStep}
          onRosterStep={onRosterStep}
          draft={draft}
          photo={photo}
          formId={formId}
          submission={submission}
          analytics={analytics}
          rosterFilter={rosterFilter}
          setRosterFilter={setRosterFilter}
          generationId={generationId}
          setGenerationId={setGenerationId}
        />
      </Suspense>
    </LocalErrorBoundary>
  );
}

function SettlementCreateView({
  diningId,
  step,
  onAmountStep,
  onRosterStep,
  draft,
  photo,
  formId,
  submission,
  analytics,
  rosterFilter,
  setRosterFilter,
  generationId,
  setGenerationId,
}: Pick<SettlementCreateNavigation, 'step' | 'onAmountStep' | 'onRosterStep'> & {
  diningId: string;
  draft: ReturnType<typeof useSettlementForm>;
  photo: ReturnType<typeof usePhotoPicker>;
  formId: string;
  submission: ReturnType<typeof useSettlementSubmission>;
  analytics: ReturnType<typeof useSettlementDraftAnalytics>;
  rosterFilter: RosterFilter;
  setRosterFilter: (filter: RosterFilter) => void;
  generationId: number | null;
  setGenerationId: (id: number) => void;
}) {
  const { apiOptions } = useNativeAuthSession();

  // cursor 없이 전체 승인 회원 후보를 조회합니다.
  const [candidates, profile, generationList] = useSuspenseQueries({
    queries: [
      {
        ...participants1Options({ ...apiOptions, path: { afterpartyId: Number(diningId) } }),
        select: (data: unknown) => settlementCandidatesSchema.parse(data),
      },
      find3Options(apiOptions),
      list4Options(apiOptions),
    ],
  });
  useSettlementStep(step, analytics.recordStep);
  // 기수 API는 번호 내림차순 계약을 제공합니다.
  const generations = generationList.data.generations;
  const selectedGeneration = generations.some((item) => item.generationId === generationId)
    ? generationId
    : (generations[0]?.generationId ?? null);

  return (
    <draft.form.Subscribe
      selector={(state) => ({
        selectedIds: state.values.recipientUserIds,
        pending: state.isSubmitting,
        invalid: state.submissionAttempts > 0 && !state.isValid,
      })}
    >
      {({ selectedIds, pending, invalid }) => (
        <>
          {step === 'roster' ? (
            <SettlementRoster
              rosterFilter={rosterFilter}
              onRosterFilterChange={setRosterFilter}
              generationFilter={{
                generations,
                selectedId: selectedGeneration,
                onChange: setGenerationId,
              }}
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
                  .filter((candidate) => selectedIds.includes(candidate.userId))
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
                  onClick={() => {
                    analytics.trackRosterConfirmed(selectedIds);
                    onAmountStep();
                  }}
                  data-analytics-public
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

function renderSettlementCreateError({ error, resetErrorBoundary }: FallbackProps) {
  return (
    <ErrorState
      variant="page"
      title={
        isSettlementVotingOpen(error)
          ? '투표가 마감된 후 정산할 수 있어요.'
          : '정산 후보를 불러오지 못했어요.'
      }
      onRetry={resetErrorBoundary}
    />
  );
}
