/** 목록은 사진을 미리 보여주고 상세 캐러셀에서만 전체보기를 제공합니다. */
import { useEffect, useState, type KeyboardEvent } from 'react';
import { IconPictureLine } from '@karrotmarket/react-monochrome-icon';
import { Box, Grid, HStack, PullToRefresh } from '@seed-design/react';
import { Icon, Text } from '@yapp-plus/ui';
import { ImageViewer, ImageViewerGroup } from '@/shared/ui/image-viewer';
import type { MoimPostProps } from './moim-post';
import * as styles from './moim-post.css';

/** 게시물별로 전체보기 선택을 격리하고, 닫으면 원래 사진 버튼과 스크롤 위치를 유지합니다. */
export function PostPhotos({
  post,
  variant,
  lazyPreview,
  onSelectPhoto,
  onPhotoError,
  onPhotoLoad,
}: Pick<
  MoimPostProps,
  'post' | 'variant' | 'lazyPreview' | 'onSelectPhoto' | 'onPhotoError' | 'onPhotoLoad'
>) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [position, setPosition] = useState(0);
  const [failedPreview, setFailedPreview] = useState<string>();
  const count = post.photos.length;

  if (variant === 'list') {
    const total = post.photoCount ?? count;
    const previews = post.photos.slice(0, 2);

    if (previews.length < Math.min(total, 2) || previews.some(({ src }) => src === failedPreview)) {
      return (
        <Text as="p" textStyle="t3Regular" color="fg.neutralSubtle">
          사진 {total}장
        </Text>
      );
    }

    return (
      <Grid
        columns={total > 2 ? 'minmax(0, 1fr) 118px' : count}
        rows={total > 2 ? 2 : 1}
        gap="x1"
        height="200px"
      >
        {previews.map(({ src, alt }, index) => (
          <Box className={styles.photo} key={index} gridRow={index === 0 ? '1 / -1' : undefined}>
            <img
              src={src}
              alt={alt}
              className={styles.image}
              loading={lazyPreview ? 'lazy' : undefined}
              onError={() => {
                setFailedPreview(src);
                onPhotoError?.(index);
              }}
            />
          </Box>
        ))}
        {total > 2 && (
          <Box className={styles.photo}>
            <Text textStyle="t5Bold" className={styles.more}>
              +{total - 2}
            </Text>
          </Box>
        )}
      </Grid>
    );
  }
  const items = post.photos.map((photo, index) => ({
    ...photo,
    id: String(index),
    onError: () => onPhotoError?.(index),
  }));
  const select = (id: string) => {
    setSelectedId(id);
    onSelectPhoto?.({ postId: post.id, index: Number(id) });
  };

  return (
    <ImageViewerGroup>
      <Box position="relative" minWidth="0">
        <HStack
          gap="x0"
          align="stretch"
          height="260px"
          className={styles.carousel}
          {...PullToRefresh.preventPull}
          onScroll={(event) => {
            const { scrollLeft, clientWidth } = event.currentTarget;

            if (clientWidth) {
              setPosition(Math.max(0, Math.min(count - 1, Math.round(scrollLeft / clientWidth))));
            }
          }}
        >
          {items.map((item, index) => (
            <button
              key={item.id}
              type="button"
              className={styles.photo}
              aria-label={`${item.alt}, ${count}장 중 ${index + 1}번째 사진 크게 보기`}
              aria-haspopup="dialog"
              onClick={(event) => {
                // 터치 시 버튼에 포커스를 주지 않는 브라우저에서도 닫은 뒤 이 버튼으로 복귀합니다.
                event.currentTarget.focus({ preventScroll: true });
                select(item.id);
              }}
              onKeyDown={focusAdjacentPhoto}
            >
              <CarouselImage
                key={item.src}
                src={item.src}
                onError={() => onPhotoError?.(index)}
                onLoad={() => onPhotoLoad?.(index)}
              />
            </button>
          ))}
        </HStack>
        {count > 1 && (
          <output className={styles.counter}>
            <Text textStyle="t2Medium">
              {position + 1} / {count}
            </Text>
          </output>
        )}
      </Box>
      <ImageViewer
        items={items}
        navigation={{ imageId: selectedId, onSelect: select, onClose: () => setSelectedId(null) }}
      />
    </ImageViewerGroup>
  );
}

function CarouselImage({
  src,
  onError,
  onLoad,
}: {
  src: string;
  onError?: () => void;
  onLoad?: () => void;
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!src) {
      onError?.();
    }
  }, [src, onError]);

  if (failed || !src) {
    return <Icon svg={<IconPictureLine />} size="x8" color="fg.neutralSubtle" />;
  }

  return (
    <img
      src={src}
      alt=""
      className={styles.image}
      onLoad={onLoad}
      onError={() => {
        setFailed(true);
        onError?.();
      }}
    />
  );
}

function focusAdjacentPhoto(event: KeyboardEvent<HTMLButtonElement>) {
  if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') {
    return;
  }
  event.preventDefault();
  const button = event.currentTarget;
  const next =
    event.key === 'ArrowRight' ? button.nextElementSibling : button.previousElementSibling;

  if (next instanceof HTMLButtonElement) {
    next.focus();
  }
}
