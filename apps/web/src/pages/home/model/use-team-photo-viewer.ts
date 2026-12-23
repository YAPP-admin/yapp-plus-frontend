/** 홈의 사진 전체보기만 step에 추가하며 다른 탭·홈 조회 조건을 보존합니다. */
import { useActivity, useActivityParams, useStepFlow } from '@stackflow/react';
import { useScreenActiveContext } from '@/shared/lib/screen-activity';
import type { ImageViewerNavigation } from '@/shared/ui/image-viewer';

/** 비활성 홈에서는 뷰어를 숨기고, 닫기는 사진을 열기 전 홈 이력으로 복귀합니다. */
export function useTeamPhotoViewer(): ImageViewerNavigation {
  const active = useScreenActiveContext();
  const activity = useActivity();
  const params = useActivityParams<'Tabs'>();
  const flow = useStepFlow('Tabs');
  const imageId = active ? (params.imageId ?? null) : null;

  return {
    imageId,
    onSelect: (id) => {
      if (!imageId) {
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
