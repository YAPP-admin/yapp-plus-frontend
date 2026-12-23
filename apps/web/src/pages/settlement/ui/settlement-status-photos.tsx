/** 받을 돈의 사진별 썸네일을 공통 전체보기에 연결합니다. 조회와 탐색 이력은 호출자가 소유합니다. */
import { useState } from 'react';
import { HStack } from '@seed-design/react';
import { motion, useReducedMotion } from 'motion/react';
import type { SettlementPhotoResponse } from '@yapp-plus/api/generated';
import { ActionButton, Text } from '@yapp-plus/ui';
import {
  ImageViewer,
  ImageViewerGroup,
  type ImageViewerNavigation,
} from '@/shared/ui/image-viewer';
import * as styles from './settlement-send-page.css';

/** 사진 주소를 빌려 쓰며 만료·실패 사진도 원래 순서와 장수에 포함합니다. */
export function SettlementStatusPhotos({
  settlementId,
  photos,
  navigation,
}: {
  settlementId: number;
  photos: SettlementPhotoResponse[];
  navigation: ImageViewerNavigation;
}) {
  const reducedMotion = useReducedMotion();
  const [imageStates, setImageStates] = useState<
    Record<string, { ratio?: number; failed?: boolean }>
  >({});
  const items = photos.map((photo, index) => ({
    id: `${settlementId}:${photo.imageId ?? `index-${index}`}`,
    src: photo.readUrl,
    alt: `증빙 사진 ${index + 1}`,
    aspectRatio: photo.readUrl ? imageStates[photo.readUrl]?.ratio : undefined,
  }));

  return (
    <ImageViewerGroup>
      {items.length > 0 && (
        <HStack gap="x2" flexWrap="wrap" minWidth="0">
          {items.map((item) => {
            const orientation = (item.aspectRatio ?? 1) > 1 ? 'landscape' : 'portrait';
            const failed = item.src && imageStates[item.src]?.failed;

            return (
              <ActionButton
                key={item.id}
                variant="ghost"
                size="small"
                type="button"
                className={styles.thumbnail}
                aria-label={`${item.alt} 크게 보기`}
                onClick={() => navigation.onSelect(item.id)}
              >
                <motion.span
                  className={styles.photoFrame}
                  layoutId={reducedMotion ? undefined : `${item.id}:frame`}
                  data-viewer-selected={navigation.imageId === item.id || undefined}
                >
                  <motion.span
                    className={styles.photoContent[orientation]}
                    layoutId={reducedMotion ? undefined : `${item.id}:image`}
                  >
                    {item.src && !failed ? (
                      <img
                        src={item.src}
                        alt=""
                        className={styles.image[orientation]}
                        onLoad={(event) => {
                          const { naturalWidth, naturalHeight } = event.currentTarget;
                          const src = item.src;

                          if (src && naturalHeight > 0) {
                            setImageStates((states) => ({
                              ...states,
                              [src]: { ratio: naturalWidth / naturalHeight },
                            }));
                          }
                        }}
                        onError={() => {
                          const src = item.src;

                          if (src) {
                            setImageStates((states) => ({ ...states, [src]: { failed: true } }));
                          }
                        }}
                      />
                    ) : (
                      <Text textStyle="t1Regular" color="fg.neutralSubtle">
                        {item.src ? '보기 실패' : '사진 만료'}
                      </Text>
                    )}
                  </motion.span>
                </motion.span>
              </ActionButton>
            );
          })}
        </HStack>
      )}
      <ImageViewer items={items} navigation={navigation} />
    </ImageViewerGroup>
  );
}
