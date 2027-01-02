/** 서버 사진 주소를 빌려 카드별 증빙 목록과 공통 전체보기를 연결합니다. */
import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ActionButton, Text } from '@yapp-plus/ui';
import { ImageViewer, ImageViewerGroup } from '@/shared/ui/image-viewer';
import type { useSettlementSend } from '../model/use-settlement-send';
import { useSettlementPhotoViewer } from '../model/use-settlement-photo-viewer';
import * as styles from './settlement-send-page.css';

type Photos = ReturnType<typeof useSettlementSend>['payableSettlements'][number]['photos'];

/** 만료 사진도 목록에서 제외하지 않아 원래 순서와 장수를 유지합니다. */
export function SettlementPhotos({
  settlementId,
  photos,
}: {
  settlementId: number;
  photos: Photos;
}) {
  const viewer = useSettlementPhotoViewer(settlementId);
  const reducedMotion = useReducedMotion();
  const [aspectRatio, setAspectRatio] = useState(1);
  const orientation = aspectRatio > 1 ? 'landscape' : 'portrait';
  const items = photos.map((photo, index) => ({
    id: `${settlementId}:${photo.imageId ?? `index-${index}`}`,
    src: photo.readUrl ?? null,
    alt: `증빙 사진 ${index + 1}`,
    aspectRatio: index === 0 ? aspectRatio : undefined,
  }));
  const first = items[0];
  const layoutId = `settlement:${settlementId}`;

  return (
    <ImageViewerGroup>
      {first ? (
        <ActionButton
          variant="ghost"
          size="small"
          type="button"
          className={styles.thumbnail}
          aria-label={`증빙 사진 ${photos.length}장 보기`}
          onClick={() => viewer.onSelect(first.id)}
        >
          <motion.span
            className={styles.photoFrame}
            layoutId={reducedMotion ? undefined : `${layoutId}:frame`}
            data-viewer-selected={viewer.imageId !== null || undefined}
          >
            <motion.span
              className={styles.photoContent[orientation]}
              layoutId={reducedMotion ? undefined : `${layoutId}:image`}
            >
              {first.src ? (
                <img
                  className={styles.image[orientation]}
                  src={first.src}
                  alt="증빙 사진"
                  onLoad={(event) => {
                    const element = event.currentTarget;

                    if (element.naturalHeight > 0) {
                      setAspectRatio(element.naturalWidth / element.naturalHeight);
                    }
                  }}
                />
              ) : null}
            </motion.span>
          </motion.span>
          {photos.length > 1 ? (
            <Text as="span" textStyle="t2Regular" className={styles.count}>
              +{photos.length - 1}
            </Text>
          ) : null}
        </ActionButton>
      ) : null}
      <ImageViewer items={items} navigation={viewer} layoutId={layoutId} />
    </ImageViewerGroup>
  );
}
