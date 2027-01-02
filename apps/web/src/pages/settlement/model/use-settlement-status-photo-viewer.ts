/** 받을 돈 상세의 사진 선택을 Stackflow step으로 관리하며 주소는 이력에 저장하지 않습니다. */
import { useActivity, useActivityParams, useStepFlow } from '@stackflow/react';
import type { ImageViewerNavigation } from '@/shared/ui/image-viewer';

/** 사진 전환은 현재 step만 교체하고 닫을 때 정산 상세와 선택 탭을 유지합니다. */
export function useSettlementStatusPhotoViewer(): ImageViewerNavigation {
  const activity = useActivity();
  const params = useActivityParams<'SettlementStatus'>();
  const flow = useStepFlow('SettlementStatus');

  return {
    imageId: activity.isActive ? (params.imageId ?? null) : null,
    onSelect: (imageId) => {
      if (params.imageId) {
        flow.replaceStep({ ...params, imageId }, { targetActivityId: activity.id });
      } else {
        flow.pushStep({ ...params, imageId }, { targetActivityId: activity.id });
      }
    },
    onClose: () => {
      if (params.imageId) {
        flow.popStep({ targetActivityId: activity.id });
      }
    },
  };
}
