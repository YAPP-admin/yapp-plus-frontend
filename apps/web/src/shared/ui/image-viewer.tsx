/** 사진 표시는 공통 뷰어가, 선택·닫기와 이력 수명은 호출 화면이 소유합니다. */
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { IconChevronLeftLine, IconChevronRightLine } from '@karrotmarket/react-monochrome-icon';
import { ActionButton, Icon } from '@yapp-plus/ui';
import * as styles from './image-viewer.css';

/** src는 원본 주소를 빌려 사용하며, 뷰어는 object URL을 생성하거나 해제하지 않습니다. */
export type ImageViewerItem = { id: string; src: string | null; alt: string };

/** 선택 식별자는 화면 이력에 연결할 수 있으며, 닫으면 null로 되돌립니다. */
export type ImageViewerNavigation = {
  imageId: string | null;
  onSelect: (imageId: string) => void;
  onClose: () => void;
};

/** 선택한 사진이 있을 때만 modal을 엽니다. 브라우저 기본 핀치와 배율은 제어하지 않습니다. */
export function ImageViewer({
  items,
  navigation,
}: {
  items: ImageViewerItem[];
  navigation: ImageViewerNavigation;
}) {
  const index = items.findIndex((item) => item.id === navigation.imageId);
  const item = items[index];
  useEffect(() => {
    if (navigation.imageId !== null && !item) {
      navigation.onClose();
    }
  }, [item, navigation]);
  return item ? (
    <OpenImageViewer items={items} index={index} item={item} navigation={navigation} />
  ) : null;
}

function OpenImageViewer({
  items,
  index,
  item,
  navigation,
}: {
  items: ImageViewerItem[];
  index: number;
  item: ImageViewerItem;
  navigation: ImageViewerNavigation;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const viewportRef = useRef<HTMLButtonElement>(null);
  const gesture = useRef({ pointers: new Set<number>(), x: 0, y: 0, moved: false });

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  useEffect(() => {
    if (item.id && viewportRef.current) {
      viewportRef.current.scrollTop = 0;
    }
  }, [item.id]);

  const selectAdjacent = (offset: number) => {
    const next = items[index + offset];
    if (next) {
      // 끝 사진의 이동 버튼이 disabled가 되어도 방향키 탐색의 포커스를 유지합니다.
      viewportRef.current?.focus({ preventScroll: true });
      navigation.onSelect(next.id);
    }
  };

  return createPortal(
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-label="이미지 전체보기"
      onCancel={(event) => {
        // 브라우저 닫기 요청도 화면 이력을 한 단계 되돌리는 동일한 경로로 전달합니다.
        event.preventDefault();
        navigation.onClose();
      }}
      onKeyDown={(event) => {
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
          event.preventDefault();
          event.stopPropagation();
          selectAdjacent(event.key === 'ArrowLeft' ? -1 : 1);
        }
      }}
    >
      <ActionButton
        variant="ghost"
        ref={viewportRef}
        type="button"
        className={styles.viewport}
        aria-label="사진 또는 배경을 눌러 전체보기 닫기"
        onPointerDown={(event) => {
          const state = gesture.current;
          if (event.isPrimary) {
            state.pointers.clear();
          }
          if (!state.pointers.size) {
            state.x = event.clientX;
            state.y = event.clientY;
            state.moved = false;
          }
          state.pointers.add(event.pointerId);
          if (state.pointers.size > 1) {
            state.moved = true;
          }
        }}
        onPointerMove={(event) => {
          const state = gesture.current;
          if (
            state.pointers.has(event.pointerId) &&
            Math.hypot(event.clientX - state.x, event.clientY - state.y) > 8
          ) {
            state.moved = true;
          }
        }}
        onPointerUp={(event) => gesture.current.pointers.delete(event.pointerId)}
        onPointerCancel={(event) => {
          gesture.current.pointers.delete(event.pointerId);
          gesture.current.moved = true;
        }}
        onScroll={() => {
          gesture.current.moved = true;
        }}
        onClick={() => {
          if (!gesture.current.moved) {
            navigation.onClose();
          }
        }}
      >
        <span className={styles.imageArea}>
          <ViewerImage key={`${item.id}:${item.src}`} item={item} />
        </span>
      </ActionButton>
      <div className={styles.toolbar}>
        <ActionButton
          type="button"
          variant="ghost"
          layout="iconOnly"
          className={styles.control}
          aria-label="전체보기 뒤로가기"
          onClick={navigation.onClose}
        >
          <Icon svg={<IconChevronLeftLine />} color="palette.staticWhite" />
        </ActionButton>
      </div>
      <div className={styles.navigation}>
        {items.length > 1 ? (
          <ActionButton
            type="button"
            variant="ghost"
            layout="iconOnly"
            className={styles.control}
            aria-label="이전 사진"
            disabled={index === 0}
            onClick={() => selectAdjacent(-1)}
          >
            <Icon svg={<IconChevronLeftLine />} color="palette.staticWhite" />
          </ActionButton>
        ) : null}
        <span className={styles.counter} aria-live="polite">
          {index + 1} / {items.length}
        </span>
        {items.length > 1 ? (
          <ActionButton
            type="button"
            variant="ghost"
            layout="iconOnly"
            className={styles.control}
            aria-label="다음 사진"
            disabled={index === items.length - 1}
            onClick={() => selectAdjacent(1)}
          >
            <Icon svg={<IconChevronRightLine />} color="palette.staticWhite" />
          </ActionButton>
        ) : null}
      </div>
    </dialog>,
    document.body,
  );
}

function ViewerImage({ item }: { item: ImageViewerItem }) {
  const [state, setState] = useState<'loading' | 'loaded' | 'error'>(
    item.src ? 'loading' : 'error',
  );
  return (
    <>
      {state === 'loaded' ? null : (
        <output className={styles.message}>
          {state === 'error' ? '이미지를 표시하지 못했어요.' : '이미지를 불러오고 있어요.'}
        </output>
      )}
      {item.src && state !== 'error' ? (
        <img
          src={item.src}
          alt={item.alt}
          className={styles.image}
          draggable={false}
          onLoad={() => setState('loaded')}
          onError={() => setState('error')}
        />
      ) : null}
    </>
  );
}
