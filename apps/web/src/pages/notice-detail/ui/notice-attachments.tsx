/** 기존 첨부 썸네일을 유지하고 클릭한 사진을 공통 전체보기와 연결합니다. */
import { ImageFrame, Skeleton } from '@seed-design/react';
import { ActionButton } from '@yapp-plus/ui';
import { ImageViewer } from '@/shared/ui/image-viewer';
import { useNoticeImageViewer } from '../model/use-notice-image-viewer';
import { skeletonPlaceholder } from '@/shared/ui/skeleton.css';
import type { MemberNoticeDetail } from '../model/notice-detail-query';
import {
  attachmentFallback,
  attachmentLoading,
  attachmentImage,
  attachmentItem,
  attachmentSection,
  attachmentTrigger,
} from './notice-detail-page.css';

/** 이미지 순서와 대체 텍스트를 유지하며, 이미지가 없으면 영역을 표시하지 않는다. */
export function NoticeAttachments({ images }: { images: MemberNoticeDetail['images'] }) {
  const viewer = useNoticeImageViewer();
  if (!images.length) {
    return <ImageViewer items={[]} navigation={viewer} />;
  }

  return (
    <>
      <section className={attachmentSection} aria-label="첨부 이미지">
        {images.map((image, index) => (
          <figure
            key={image.imageKey}
            className={attachmentItem}
            aria-label={`${images.length}장 중 ${index + 1}번째 이미지`}
          >
            <ActionButton
              variant="ghost"
              type="button"
              className={attachmentTrigger}
              aria-label={`${image.filename} 전체보기`}
              onClick={() => viewer.onSelect(image.imageKey)}
            >
              <NoticeAttachmentImage key={image.readUrl} src={image.readUrl} alt={image.filename} />
            </ActionButton>
          </figure>
        ))}
      </section>
      <ImageViewer
        items={images.map((image) => ({
          id: image.imageKey,
          src: image.readUrl,
          alt: image.filename,
        }))}
        navigation={viewer}
      />
    </>
  );
}

function NoticeAttachmentImage({ src, alt }: { src: string; alt: string }) {
  return (
    <ImageFrame
      className={attachmentImage}
      ratio={4 / 5}
      borderRadius={0}
      stroke={false}
      src={src}
      alt={alt}
      fallback={
        <>
          <Skeleton
            className={`${skeletonPlaceholder} ${attachmentLoading}`}
            width="full"
            height="full"
            radius="0"
            aria-hidden="true"
          />
          <div className={attachmentFallback}>이미지를 표시하지 못했어요.</div>
        </>
      }
    />
  );
}
