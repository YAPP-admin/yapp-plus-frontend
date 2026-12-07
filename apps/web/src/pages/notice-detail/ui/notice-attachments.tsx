/** 기존 첨부 썸네일을 유지하고 클릭한 사진을 공통 전체보기와 연결합니다. */
import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ImageFrame, Skeleton } from '@seed-design/react';
import { ActionButton } from '@yapp-plus/ui';
import { ImageViewer, ImageViewerGroup } from '@/shared/ui/image-viewer';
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
  attachmentSurface,
  attachmentContent,
} from './notice-detail-page.css';

/** 이미지 순서와 대체 텍스트를 유지하며, 이미지가 없으면 영역을 표시하지 않는다. */
export function NoticeAttachments({ images }: { images: MemberNoticeDetail['images'] }) {
  const viewer = useNoticeImageViewer();
  const reducedMotion = useReducedMotion();
  const [aspectRatios, setAspectRatios] = useState<Record<string, number>>({});
  if (!images.length) {
    return <ImageViewer items={[]} navigation={viewer} />;
  }

  return (
    <ImageViewerGroup>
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
              <motion.span
                key={image.imageKey}
                layoutId={reducedMotion ? undefined : `${image.imageKey}:frame`}
                layoutCrossfade={false}
                data-viewer-selected={viewer.imageId === image.imageKey || undefined}
                className={attachmentSurface}
                onLoadCapture={(event) => {
                  const imageElement = event.target;
                  if (imageElement instanceof HTMLImageElement && imageElement.naturalHeight > 0) {
                    const ratio = imageElement.naturalWidth / imageElement.naturalHeight;
                    setAspectRatios((previous) =>
                      previous[image.imageKey] === ratio
                        ? previous
                        : { ...previous, [image.imageKey]: ratio },
                    );
                  }
                }}
              >
                <motion.span
                  layoutId={reducedMotion ? undefined : `${image.imageKey}:image`}
                  layoutCrossfade={false}
                  className={attachmentContent}
                  style={{
                    width: `${Math.max(1, (aspectRatios[image.imageKey] ?? 4 / 5) / (4 / 5)) * 100}%`,
                  }}
                >
                  <NoticeAttachmentImage
                    key={image.readUrl}
                    src={image.readUrl}
                    alt={image.filename}
                    aspectRatio={aspectRatios[image.imageKey] ?? 4 / 5}
                  />
                </motion.span>
              </motion.span>
            </ActionButton>
          </figure>
        ))}
      </section>
      <ImageViewer
        items={images.map((image) => ({
          id: image.imageKey,
          src: image.readUrl,
          alt: image.filename,
          aspectRatio: aspectRatios[image.imageKey],
        }))}
        navigation={viewer}
      />
    </ImageViewerGroup>
  );
}

function NoticeAttachmentImage({
  src,
  alt,
  aspectRatio,
}: {
  src: string;
  alt: string;
  aspectRatio: number;
}) {
  return (
    <ImageFrame
      className={attachmentImage}
      ratio={aspectRatio}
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
