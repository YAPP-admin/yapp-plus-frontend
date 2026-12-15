/** 조회 오류 경계가 내부 화면을 다시 만들어도 작성 진행 상태는 초안과 함께 유지합니다. */
import { useEffect, useEffectEvent, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useActivityPop } from '@/shared/lib/activity-pop';
import { captureAnalyticsEvent } from '@/shared/lib/analytics/capture';
import { observeAppForeground } from '@/shared/lib/analytics/foreground';
import { useScreenActiveContext } from '@/shared/lib/screen-activity';
import { settlementSubmitSchema } from './settlement-form';

type Step = 'roster' | 'amount';

/** 조회가 끝나 실제로 표시할 수 있는 단계에서만 준비를 알립니다. */
export function useSettlementStep(step: Step, onReady: (step: Step) => void) {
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

/** 생성과 수정은 진입 단계가 반대입니다. 이전 단계로 돌아가도 도달한 단계는 유지합니다. */
export function useSettlementDraftAnalytics(
  diningId: number,
  isEdit: boolean,
  settlementId?: number,
) {
  const client = useQueryClient();
  const progress = useRef<Step | 'saved' | null>(null);
  const properties = { dining_id: String(diningId), is_edit: isEdit };
  useActivityPop(() => {
    const step = progress.current;
    if (step && step !== 'saved') {
      captureAnalyticsEvent(client, {
        name: 'settlement_create_abandoned',
        properties: { ...properties, step },
      });
    }
  });

  function recordStep(step: Step) {
    if (progress.current === null) {
      captureAnalyticsEvent(client, {
        name: isEdit ? 'settlement_edit_started' : 'settlement_create_started',
        properties: {
          dining_id: properties.dining_id,
          ...(isEdit && settlementId !== undefined && { settlement_id: String(settlementId) }),
        },
      });
    }
    const initialStep = isEdit ? 'amount' : 'roster';
    if (progress.current === null || progress.current === initialStep) {
      progress.current = step;
    }
  }

  function trackRosterConfirmed(recipientIds: number[]) {
    if (!settlementSubmitSchema.shape.recipientUserIds.safeParse(recipientIds).success) {
      return;
    }
    captureAnalyticsEvent(client, {
      name: 'settlement_roster_confirmed',
      properties: { ...properties, participant_count: recipientIds.length + 1 },
    });
  }

  function markSaved() {
    progress.current = 'saved';
  }

  return { recordStep, trackRosterConfirmed, markSaved };
}
