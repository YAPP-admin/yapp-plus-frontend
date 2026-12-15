/** 편집 시작 시점의 원본·초안을 소유하고 잠금 정책과 저장 요청을 연결합니다. */
import { Suspense, useId, useState } from 'react';
import type { FallbackProps } from 'react-error-boundary';
import { useSuspenseQuery } from '@tanstack/react-query';
import { VStack } from '@seed-design/react';
import { ActionButton, Text } from '@yapp-plus/ui';
import { z } from 'zod';
import {
  detailOptions,
  zSettlementDetailResponse,
  zSettlementPhotoResponse,
} from '@yapp-plus/api/generated';
import { useNativeAuthSession } from '@/features/auth';
import { usePhotoPicker } from '@/shared/lib/use-photo-picker';
import { LocalErrorBoundary } from '@/shared/ui/local-error-boundary';
import { ErrorState } from '@/shared/ui/error-state';
import { useSettlementForm } from '../model/settlement-form';
import { useSettlementSubmission } from '../model/use-settlement-submission';
import {
  useSettlementDraftAnalytics,
  useSettlementStep,
} from '../model/use-settlement-draft-analytics';
import { SettlementFormFields } from './settlement-form';
import { SettlementEditRoster } from './settlement-edit-roster';
import type { RosterFilter } from './settlement-roster';
import { lockNotice } from './settlement-form.css';
import * as styles from './settlement-roster.css';

const EDIT_DETAIL = zSettlementDetailResponse
  .required({
    bank: true,
    accountNumber: true,
    accountHolder: true,
    totalAmount: true,
    perPersonAmount: true,
    recipientUserIds: true,
    paidCount: true,
  })
  .extend({
    isMe: z.literal(true),
    totalAmount: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
    perPersonAmount: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
    recipientUserIds: z.array(z.number().int().positive().max(Number.MAX_SAFE_INTEGER)).min(1),
    revision: z.number().int().nonnegative(),
    photos: z.array(zSettlementPhotoResponse.extend({ imageId: z.number().int().positive() })),
  });

/** 최초 상세 캐시를 초안으로 사용하며 재조회로 입력이나 revision을 덮어쓰지 않습니다. */
export function SettlementEditForm({
  diningId,
  settlementId,
  step,
  onRosterStep,
  onAmountStep,
  onSaved,
}: {
  diningId: number;
  settlementId: number;
  step: 'roster' | 'amount';
  onRosterStep: () => void;
  onAmountStep: () => void;
  onSaved: () => void;
}) {
  const { apiOptions } = useNativeAuthSession();
  const { data } = useSuspenseQuery({
    ...detailOptions({ ...apiOptions, path: { afterpartyId: diningId, settlementId } }),
    select: (response: unknown) => EDIT_DETAIL.parse(response),
    refetchOnMount: false,
  });
  // 초안과 revision은 편집 시작 시점으로 고정해 재조회가 사용자의 입력 기준을 바꾸지 않게 합니다.
  const [original] = useState(data);
  const [generationId, setGenerationId] = useState<number | null>(null);
  const [rosterFilter, setRosterFilter] = useState<RosterFilter>({ search: '', filter: '전체' });
  const locked = original.paidCount > 0;
  const analytics = useSettlementDraftAnalytics(diningId, true, settlementId);
  useSettlementStep(locked ? 'amount' : step, analytics.recordStep);
  const submission = useSettlementSubmission(diningId, apiOptions, {
    settlementId,
    expectedRevision: original.revision,
    original: {
      bank: original.bank,
      accountNumber: original.accountNumber,
      accountHolder: original.accountHolder,
      totalAmount: original.totalAmount,
      perPersonAmount: original.perPersonAmount,
      recipientUserIds: original.recipientUserIds,
      imageIds: original.photos.map((photo) => photo.imageId),
    },
  });
  const formId = useId();
  const draft = useSettlementForm(
    async (values) => {
      const body = locked
        ? {
            bank: original.bank,
            accountNumber: original.accountNumber,
            accountHolder: original.accountHolder,
            totalAmount: original.totalAmount,
            perPersonAmount: original.perPersonAmount,
            recipientUserIds: original.recipientUserIds,
          }
        : {
            bank: values.bank,
            accountNumber: values.accountNumber,
            accountHolder: values.accountHolder,
            totalAmount: Number(values.totalAmount),
            perPersonAmount: Number(values.chargeAmount),
            recipientUserIds: values.recipientUserIds,
          };
      if (
        await submission.submit(
          body,
          values.proofs,
          values.savedProofs.map((photo) => photo.imageId),
        )
      ) {
        analytics.markSaved();
        onSaved();
      }
    },
    {
      bank: original.bank,
      accountNumber: original.accountNumber,
      accountHolder: original.accountHolder,
      totalAmount: String(original.totalAmount),
      chargeAmount: String(original.perPersonAmount),
      recipientUserIds: [...original.recipientUserIds],
      proofs: [],
      savedProofs: [...original.photos],
    },
  );
  const photo = usePhotoPicker((files) =>
    draft.form.setFieldValue('proofs', (proofs) => [
      ...proofs,
      ...files.map((file) => ({ id: crypto.randomUUID(), file, status: 'pending' as const })),
    ]),
  );
  return (
    <draft.form.Subscribe
      selector={(state) => ({
        ids: state.values.recipientUserIds,
        pending: state.isSubmitting,
        invalid: state.submissionAttempts > 0 && !state.isValid,
      })}
    >
      {({ ids, pending, invalid }) => (
        <>
          {locked && (
            <Text as="p" className={lockNotice} textStyle="t4Regular" color="fg.neutralSubtle">
              송금 완료한 사람이 있어 증빙 사진만 수정할 수 있어요.
            </Text>
          )}
          {step === 'roster' && !locked ? (
            <LocalErrorBoundary fallbackRender={renderRosterError}>
              <Suspense fallback={<output>정산 후보를 불러오고 있어요.</output>}>
                <SettlementEditRoster
                  generationId={generationId}
                  onGenerationChange={setGenerationId}
                  rosterFilter={rosterFilter}
                  onRosterFilterChange={setRosterFilter}
                  diningId={diningId}
                  settlementId={settlementId}
                  selectedIds={ids}
                  onChange={draft.changeRecipients}
                />
              </Suspense>
            </LocalErrorBoundary>
          ) : (
            <SettlementFormFields
              formId={formId}
              draft={draft}
              photo={photo}
              memberNames={['나']}
              memberCount={ids.length + 1}
              onEditRoster={onRosterStep}
              financialLocked={locked}
              disabled={pending || submission.uncertain}
            />
          )}
          <VStack as="footer" className={styles.footer}>
            {(submission.error !== null || invalid) && (
              <Text as="p" role="alert" textStyle="t3Regular" color="fg.critical">
                {submission.error ?? '은행·계좌·예금주와 금액을 확인해 주세요.'}
              </Text>
            )}
            {step === 'roster' && !locked ? (
              <ActionButton
                disabled={ids.length === 0}
                onClick={() => {
                  analytics.trackRosterConfirmed(ids);
                  onAmountStep();
                }}
              >
                선택 완료
              </ActionButton>
            ) : (
              <ActionButton
                type="submit"
                form={formId}
                size="large"
                disabled={pending || photo.isPending || submission.uncertain}
              >
                {pending ? '수정 중…' : '수정하기'}
              </ActionButton>
            )}
          </VStack>
        </>
      )}
    </draft.form.Subscribe>
  );
}

function renderRosterError({ resetErrorBoundary }: FallbackProps) {
  return (
    <ErrorState
      variant="section"
      title="정산 후보를 불러오지 못했어요."
      onRetry={resetErrorBoundary}
    />
  );
}
