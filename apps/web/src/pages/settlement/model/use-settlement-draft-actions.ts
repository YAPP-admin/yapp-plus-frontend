/** 정산 초안의 명단 확인과 저장을 화면 이동에 연결하고 작성 진행을 기록합니다. */
import { useEffect, useEffectEvent, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { CreateClientConfig } from '@yapp-plus/api/generated';
import { useActivityPop } from '@/shared/lib/activity-pop';
import { captureAnalyticsEvent } from '@/shared/lib/analytics/capture';
import { observeAppForeground } from '@/shared/lib/analytics/foreground';
import { useScreenActiveContext } from '@/shared/lib/screen-activity';
import {
  createSettlementAbandonedEvent,
  createSettlementRosterConfirmedEvent,
  createSettlementStartedEvent,
  type SettlementStep,
} from './settlement-analytics';
import {
  settlementSubmitSchema,
  useSettlementForm,
  type SettlementSubmission,
} from './settlement-form';
import { useSettlementSubmission } from './use-settlement-submission';

type DraftOptions = {
  diningId: number;
  onAmountStep: () => void;
  apiOptions: ReturnType<CreateClientConfig>;
} & (
  | { isEdit: false; onCreated?: (recipientCount: number) => void }
  | {
      isEdit: true;
      settlementId: number;
      expectedRevision: number;
      initial: SettlementSubmission;
      locked: boolean;
      onSaved: () => void;
    }
);

function getSettlementFields(values: SettlementSubmission) {
  return {
    bank: values.bank,
    accountNumber: values.accountNumber,
    accountHolder: values.accountHolder,
    totalAmount: Number(values.totalAmount),
    perPersonAmount: Number(values.chargeAmount),
    recipientUserIds: values.recipientUserIds,
  };
}

/** 조회가 끝나 실제로 표시할 수 있는 단계에서만 준비를 알립니다. */
export function useSettlementStep(step: SettlementStep, onReady: (step: SettlementStep) => void) {
  const active = useScreenActiveContext();
  const ready = useEffectEvent(onReady);
  useEffect(() => {
    if (!active) {
      return undefined;
    }

    return observeAppForeground((foreground) => {
      if (foreground) {
        ready(step);
      }
    });
  }, [active, step]);
}

/**
 * 조회 오류로 본문이 교체돼도 초안과 최장 도달 단계를 함께 유지합니다.
 * 저장 성공을 먼저 표시해 완료 안내 후 화면 복귀가 미저장 이탈로 잡히지 않게 합니다.
 */
export function useSettlementDraftActions(options: DraftOptions) {
  const { diningId, isEdit, onAmountStep, apiOptions } = options;
  const { submit, error, uncertain } = useSettlementSubmission(
    diningId,
    apiOptions,
    isEdit
      ? {
          settlementId: options.settlementId,
          expectedRevision: options.expectedRevision,
          original: {
            ...getSettlementFields(options.initial),
            imageIds: options.initial.savedProofs.map((photo) => photo.imageId),
          },
        }
      : undefined,
  );
  const client = useQueryClient();
  const progressRef = useRef<SettlementStep | 'saved' | null>(null);
  useActivityPop(() => {
    const step = progressRef.current;

    if (step && step !== 'saved') {
      captureAnalyticsEvent(client, createSettlementAbandonedEvent(diningId, isEdit, step));
    }
  });

  function onStepReady(step: SettlementStep) {
    if (progressRef.current === null) {
      const started = createSettlementStartedEvent(
        isEdit ? { diningId, isEdit, settlementId: options.settlementId } : { diningId, isEdit },
      );
      captureAnalyticsEvent(client, started);
    }
    const initialStep = isEdit ? 'amount' : 'roster';

    if (progressRef.current === null || progressRef.current === initialStep) {
      progressRef.current = step;
    }
  }

  function confirmRoster(recipientIds: number[]) {
    if (settlementSubmitSchema.shape.recipientUserIds.safeParse(recipientIds).success) {
      captureAnalyticsEvent(
        client,
        createSettlementRosterConfirmedEvent(diningId, isEdit, recipientIds.length),
      );
    }
    onAmountStep();
  }

  async function save(values: SettlementSubmission) {
    // COM-02 송금 완료자가 있으면 증빙만 바꾸고 금융 값과 명단은 편집 시작 시점으로 고정합니다.
    const fields = isEdit && options.locked ? options.initial : values;
    const saved = await submit(
      getSettlementFields(fields),
      values.proofs,
      values.savedProofs.map((photo) => photo.imageId),
    );

    if (!saved) {
      return;
    }
    progressRef.current = 'saved';

    if (isEdit) {
      options.onSaved();
    } else {
      options.onCreated?.(values.recipientUserIds.length);
    }
  }

  const draft = useSettlementForm(save, isEdit ? options.initial : undefined);

  return { ...draft, onStepReady, confirmRoster, error, uncertain };
}
