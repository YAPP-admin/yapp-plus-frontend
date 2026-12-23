/** 송금 화면에서 카드별 사진 선택을 구분하고 전체보기 이력을 step으로 관리합니다. */
import { useActivity, useActivityParams, useStepFlow } from '@stackflow/react';
import type { ImageViewerNavigation } from '@/shared/ui/image-viewer';

/** 사진 ID의 정산 접두사로 다른 카드의 뷰어 상태를 분리합니다. 주소는 이력에 넣지 않습니다. */
export function useSettlementPhotoViewer(settlementId: number): ImageViewerNavigation {
  const activity = useActivity();
  const params = useActivityParams<'SettlementSend'>();
  const flow = useStepFlow('SettlementSend');
  const imageId =
    activity.isActive && params.imageId?.startsWith(`${settlementId}:`) ? params.imageId : null;

  return {
    imageId,
    onSelect: (id) => {
      if (imageId) {
        flow.replaceStep({ ...params, imageId: id }, { targetActivityId: activity.id });
      } else {
        flow.pushStep({ ...params, imageId: id }, { targetActivityId: activity.id });
      }
    },
    onClose: () => {
      if (imageId) {
        flow.popStep({ targetActivityId: activity.id });
      }
    },
  };
}
