/** 사진 묶음과 상세 캐러셀의 선택을 공통 전체보기에 연결합니다. */
import { useState, type KeyboardEvent } from 'react';
import { Text } from '@yapp-plus/ui';
import { ImageViewer, ImageViewerGroup } from '@/shared/ui/image-viewer';
import type { MoimPostProps } from './moim-post';
import * as styles from './moim-post.css';

/** 게시물별로 전체보기 선택을 격리하고, 닫으면 원래 사진 버튼과 스크롤 위치를 유지합니다. */
export function PostPhotos({
  post,
  variant,
  onSelectPhoto,
}: Pick<MoimPostProps, 'post' | 'variant' | 'onSelectPhoto'>) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [position, setPosition] = useState(0);
  const detail = variant === 'detail';
  const items = post.photos.map((photo, index) => ({ ...photo, id: String(index) }));
  const count = items.length;
  const select = (id: string) => {
    setSelectedId(id);
    onSelectPhoto?.({ postId: post.id, index: Number(id) });
  };
  return (
    <ImageViewerGroup>
      <div className={styles.control}>
        <div
          className={detail ? styles.carousel : styles.grid}
          data-count={count}
          onScroll={
            detail
              ? (event) => {
                  const { scrollLeft, clientWidth } = event.currentTarget;
                  if (clientWidth) {
                    setPosition(
                      Math.max(0, Math.min(count - 1, Math.round(scrollLeft / clientWidth))),
                    );
                  }
                }
              : undefined
          }
        >
          {(detail ? items : items.slice(0, 3)).map((item, index) => {
            const more = !detail && index === 2;
            return (
              <button
                key={item.id}
                type="button"
                className={styles.photo}
                aria-label={
                  more
                    ? `사진 ${count - 2}장 더 보기`
                    : `${item.alt}, ${count}장 중 ${index + 1}번째 사진 크게 보기`
                }
                aria-haspopup="dialog"
                onClick={(event) => {
                  // 터치 시 버튼에 포커스를 주지 않는 브라우저에서도 닫은 뒤 이 버튼으로 복귀합니다.
                  event.currentTarget.focus({ preventScroll: true });
                  select(item.id);
                }}
                onKeyDown={detail ? focusAdjacentPhoto : undefined}
              >
                {more ? (
                  <Text textStyle="t5Bold" className={styles.more}>
                    +{count - 2}
                  </Text>
                ) : (
                  <img src={item.src} alt="" className={styles.image} />
                )}
              </button>
            );
          })}
        </div>
        {detail && count > 1 && (
          <output className={styles.counter}>
            <Text textStyle="t2Medium">
              {position + 1} / {count}
            </Text>
          </output>
        )}
      </div>
      <ImageViewer
        items={items}
        navigation={{ imageId: selectedId, onSelect: select, onClose: () => setSelectedId(null) }}
      />
    </ImageViewerGroup>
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
