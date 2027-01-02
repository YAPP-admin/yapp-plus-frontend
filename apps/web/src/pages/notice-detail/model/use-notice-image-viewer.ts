/** 공지의 사진 선택과 링크 메뉴를 Stackflow step에 기록하며 원본 주소는 페이지에 남깁니다. */
import { useActivity, useActivityParams, useStepFlow } from '@stackflow/react';
import type { ImageViewerNavigation } from '@/shared/ui/image-viewer';

/** 사진 전환은 현재 step을 교체하고, 닫기는 공지 상세를 유지한 채 한 단계 복귀합니다. */
export function useNoticeImageViewer(): ImageViewerNavigation {
  const activity = useActivity();
  const { noticeId, imageId = null, imageMenu } = useActivityParams<'NoticeDetail'>();
  const flow = useStepFlow('NoticeDetail');

  return {
    imageId: activity.isActive ? imageId : null,
    onSelect: (id) => {
      if (imageId) {
        flow.replaceStep({ noticeId, imageId: id }, { targetActivityId: activity.id });
      } else {
        flow.pushStep({ noticeId, imageId: id }, { targetActivityId: activity.id });
      }
    },
    menu: {
      open: activity.isActive && imageMenu === 'open',
      onOpenChange: (open) => {
        if (!imageId || open === (imageMenu === 'open')) {
          return;
        }

        if (open) {
          flow.pushStep(
            { noticeId, imageId, imageMenu: 'open' },
            { targetActivityId: activity.id },
          );
        } else {
          flow.popStep({ targetActivityId: activity.id });
        }
      },
    },
    onClose: () => {
      if (imageId) {
        flow.popStep({ targetActivityId: activity.id });
      }
    },
  };
}
