/** 홈에서 조회한 사진의 작은 썸네일과 공통 뷰어를 연결합니다. 조회·이력은 호출자가 소유합니다. */
import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { IconCameraFill } from '@karrotmarket/react-monochrome-icon';
import { ActionButton } from '@yapp-plus/ui';
import {
  ImageViewer,
  ImageViewerGroup,
  type ImageViewerItem,
  type ImageViewerNavigation,
} from '@/shared/ui/image-viewer';
import * as styles from './home-page.css';

/** 주소가 없으면 카메라 표시만 유지하며, 원본 주소는 생성·폐기하지 않고 빌려 씁니다. */
export function TeamPhotoThumbnail({
  image,
  navigation,
}: {
  image: ImageViewerItem;
  navigation: ImageViewerNavigation;
}) {
  const [aspectRatio, setAspectRatio] = useState(1);
  const reducedMotion = useReducedMotion();
  const orientation = aspectRatio > 1 ? 'landscape' : 'portrait';
  return (
    <ImageViewerGroup>
      {image.src ? (
        <ActionButton
          type="button"
          variant="ghost"
          className={styles.teamPhotoTrigger}
          aria-label="제출한 팀 인증 사진 전체보기"
          onClick={() => navigation.onSelect(image.id)}
        >
          <motion.span
            className={styles.teamPhotoThumbnail}
            layoutId={reducedMotion ? undefined : `${image.id}:frame`}
            layoutCrossfade={false}
            data-viewer-selected={navigation.imageId === image.id || undefined}
          >
            {/* 정사각형 자르기는 유지하고 원본 비율의 안쪽 이미지만 비례 확대합니다. */}
            <motion.span
              className={styles.teamPhotoContent[orientation]}
              layoutId={reducedMotion ? undefined : `${image.id}:image`}
              layoutCrossfade={false}
            >
              <img
                src={image.src}
                alt=""
                className={styles.teamPhotoThumbnailImage[orientation]}
                onLoad={(event) => {
                  const element = event.currentTarget;
                  if (element.naturalHeight > 0) {
                    setAspectRatio(element.naturalWidth / element.naturalHeight);
                  }
                }}
              />
            </motion.span>
          </motion.span>
        </ActionButton>
      ) : (
        <div className={styles.teamPhotoThumbnail}>
          <IconCameraFill width={20} height={20} aria-hidden="true" />
        </div>
      )}
      <ImageViewer items={image.src ? [{ ...image, aspectRatio }] : []} navigation={navigation} />
    </ImageViewerGroup>
  );
}
