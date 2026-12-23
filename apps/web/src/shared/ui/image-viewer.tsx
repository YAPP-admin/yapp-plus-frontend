/** 사진 표시는 공통 뷰어가, 선택·닫기와 이력 수명은 호출 화면이 소유합니다. */
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import {
  AnimatePresence,
  LayoutGroup,
  MotionConfig,
  motion,
  useIsPresent,
  useReducedMotion,
  type Transition,
} from 'motion/react';
import '@seed-design/css/recipes/dialog.css';
import {
  PullToRefresh,
  DialogRoot,
  DialogBackdrop,
  DialogPositioner,
  DialogContent,
  Portal,
} from '@seed-design/react';
import { IconChevronLeftLine, IconChevronRightLine } from '@karrotmarket/react-monochrome-icon';
import { ActionButton, Icon } from '@yapp-plus/ui';
import * as styles from './image-viewer.css';
import { z } from 'zod';
import { useVisualViewportZoomed } from '@/shared/lib/use-visual-viewport-zoomed';
import { ImageViewerMenu } from './image-viewer-menu';

const imageLinkSchema = z.url({ protocol: /^https?$/ });

// 이미지의 크기·위치와 배경 투명도가 같은 곡선으로 함께 변합니다.
const VIEWER_TRANSITION: Transition = { type: 'tween', duration: 0.2, ease: 'easeOut' };

/** 썸네일과 뷰어의 layoutId를 갤러리별로 격리하고 모션 감소 설정을 함께 적용합니다. */
export function ImageViewerGroup({ children }: { children: ReactNode }) {
  return (
    <LayoutGroup id={useId()}>
      <MotionConfig reducedMotion="user" transition={VIEWER_TRANSITION}>
        {children}
      </MotionConfig>
    </LayoutGroup>
  );
}

/** src는 원본 주소를 빌려 사용하며, 뷰어는 object URL을 생성하거나 해제하지 않습니다. */
export type ImageViewerItem = {
  id: string;
  src: string | null;
  alt: string;

  /** 이미지를 감싼 HTTP(S) 링크는 전체보기의 메뉴에서 제공합니다. */
  href?: string;

  /** 썸네일에서 확인한 원본 비율로 첫 Motion 측정 전에 확대 영역의 높이를 확보합니다. */
  aspectRatio?: number;

  /** 원본 이미지를 불러오지 못하면 상위 화면에 알립니다. */
  onError?: () => void;
};

/** 선택 식별자는 화면 이력에 연결할 수 있으며, 닫으면 null로 되돌립니다. */
export type ImageViewerNavigation = {
  imageId: string | null;
  onSelect: (imageId: string) => void;
  onClose: () => void;

  /** 화면 이력에 메뉴를 연결할 때 제공하며, 없으면 뷰어 내부에서 관리합니다. */
  menu?: { open: boolean; onOpenChange: (open: boolean) => void };
};

/** 선택한 사진이 있을 때만 modal을 엽니다. 브라우저 기본 핀치와 배율은 제어하지 않습니다. */
export function ImageViewer({
  items,
  navigation,
  layoutId,
  privateContent,
}: {
  items: ImageViewerItem[];
  navigation: ImageViewerNavigation;

  /** 사진 여러 장이 한 썸네일로 복귀할 때 공유하며, 생략하면 사진 ID로 연결합니다. */
  layoutId?: string;

  /** 녹화 SDK에 전체보기 포털을 전달하지 않을 때 사용합니다. */
  privateContent?: boolean;
}) {
  const index = items.findIndex((item) => item.id === navigation.imageId);
  const item = items[index];
  useEffect(() => {
    if (navigation.imageId !== null && !item) {
      navigation.onClose();
    }
  }, [item, navigation]);

  // 보호되는 사진은 만료나 권한 상실 뒤 종료 애니메이션에 남지 않도록 즉시 제거합니다.
  if (privateContent && !item) {
    return null;
  }

  return (
    <AnimatePresence>
      {item ? (
        <OpenImageViewer
          key="viewer"
          items={items}
          index={index}
          item={item}
          navigation={navigation}
          layoutId={layoutId}
          privateContent={privateContent}
        />
      ) : null}
    </AnimatePresence>
  );
}

function OpenImageViewer({
  items,
  index,
  item,
  navigation,
  layoutId,
  privateContent,
}: {
  items: ImageViewerItem[];
  index: number;
  item: ImageViewerItem;
  navigation: ImageViewerNavigation;
  layoutId?: string;

  /** 녹화 SDK에 전체보기 포털을 전달하지 않을 때 사용합니다. */
  privateContent?: boolean;
}) {
  const isPresent = useIsPresent();
  const reducedMotion = useReducedMotion();
  const sharedLayoutId = layoutId ?? item.id;
  const dialogRef = useRef<HTMLDivElement>(null);
  const [localMenuOpen, setLocalMenuOpen] = useState(false);
  const menuOpen = navigation.menu?.open ?? localMenuOpen;
  const setMenuOpen = navigation.menu?.onOpenChange ?? setLocalMenuOpen;
  const zoomed = useVisualViewportZoomed();
  const href = imageLinkSchema.safeParse(item.href).data;
  useEffect(() => {
    if (menuOpen && !href) {
      setMenuOpen(false);
    }
  }, [menuOpen, href, setMenuOpen]);
  const [loadedRatio, setLoadedRatio] = useState<{ imageId: string; ratio: number } | null>(null);
  const aspectRatio =
    item.aspectRatio ?? (loadedRatio?.imageId === item.id ? loadedRatio.ratio : 1);
  const closeViewer = () => {
    if (isPresent) {
      if (menuOpen) {
        setMenuOpen(false);
      } else {
        navigation.onClose();
      }
    }
  };

  const selectAdjacent = (offset: number) => {
    if (!isPresent || menuOpen) {
      return;
    }
    const next = items[index + offset];

    if (next) {
      // 끝 사진의 이동 버튼이 disabled가 되어도 방향키 탐색의 포커스를 유지합니다.
      dialogRef.current?.focus({ preventScroll: true });
      navigation.onSelect(next.id);
    }
  };

  return (
    <DialogRoot
      open
      closeOnInteractOutside={false}
      onOpenChange={(open) => {
        if (!open) {
          closeViewer();
        }
      }}
    >
      <Portal>
        <DialogPositioner className={styles.positioner} {...PullToRefresh.preventPull}>
          <DialogBackdrop asChild className={styles.backdrop}>
            <motion.div
              initial="hidden"
              animate={isPresent ? 'visible' : 'hidden'}
              exit="hidden"
              variants={{ hidden: { opacity: 0 }, visible: { opacity: 1 } }}
              transition={
                reducedMotion ? { ...VIEWER_TRANSITION, duration: 0.12 } : VIEWER_TRANSITION
              }
            />
          </DialogBackdrop>
          <DialogContent
            asChild
            className={styles.dialog}
            aria-label="이미지 전체보기"
            onKeyDown={(event) => {
              if (!menuOpen && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
                event.preventDefault();
                event.stopPropagation();
                selectAdjacent(event.key === 'ArrowLeft' ? -1 : 1);
              }
            }}
          >
            <motion.div
              ref={dialogRef}
              data-framer-portal-id="image-viewer"
              data-analytics-private={privateContent ? true : undefined}
              data-sentry-block={privateContent ? true : undefined}
              layoutRoot
              initial={reducedMotion ? { opacity: 0 } : false}
              animate={{ opacity: 1 }}
              exit={{ opacity: reducedMotion ? 0 : 1 }}
              transition={{ duration: 0.12 }}
            >
              <div className={styles.viewport}>
                <span className={styles.imageArea}>
                  {/* 바깥 AnimatePresence가 공유 이미지의 복귀와 배경 퇴장을 함께 기다립니다. */}
                  <motion.span
                    layoutId={reducedMotion ? undefined : `${sharedLayoutId}:frame`}
                    layoutCrossfade={false}
                    className={styles.imageSurface}
                    style={{ aspectRatio, width: `min(100cqw, ${100 * aspectRatio}cqh)` }}
                  >
                    <motion.span
                      layoutId={reducedMotion ? undefined : `${sharedLayoutId}:image`}
                      layoutCrossfade={false}
                      className={styles.imageContent}
                      style={{ aspectRatio }}
                    >
                      <ViewerImage
                        key={`${item.id}:${item.src}`}
                        item={item}
                        privateContent={privateContent}
                        onAspectRatio={(ratio) => setLoadedRatio({ imageId: item.id, ratio })}
                      />
                    </motion.span>
                  </motion.span>
                </span>
              </div>
              {menuOpen ? (
                <ActionButton
                  type="button"
                  variant="ghost"
                  className={styles.menuBackdrop}
                  aria-label="이미지 메뉴 닫기"
                  onClick={() => setMenuOpen(false)}
                />
              ) : null}
              <div className={styles.toolbar}>
                <ActionButton
                  type="button"
                  variant="ghost"
                  layout="iconOnly"
                  className={styles.control}
                  aria-label="전체보기 뒤로가기"
                  onClick={closeViewer}
                >
                  <Icon svg={<IconChevronLeftLine />} color="palette.staticWhite" />
                </ActionButton>
                {href && isPresent ? (
                  <ImageViewerMenu
                    href={href}
                    triggerHidden={zoomed}
                    open={menuOpen}
                    onOpenChange={setMenuOpen}
                    container={dialogRef}
                  />
                ) : null}
              </div>
              <motion.div
                className={styles.navigation}
                initial={false}
                animate={{ opacity: isPresent ? 1 : 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.08, ease: 'easeOut' }}
              >
                {items.length > 1 ? (
                  <ActionButton
                    type="button"
                    variant="ghost"
                    layout="iconOnly"
                    className={styles.control}
                    aria-label="이전 사진"
                    disabled={index === 0 || menuOpen}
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
                    disabled={index === items.length - 1 || menuOpen}
                    onClick={() => selectAdjacent(1)}
                  >
                    <Icon svg={<IconChevronRightLine />} color="palette.staticWhite" />
                  </ActionButton>
                ) : null}
              </motion.div>
            </motion.div>
          </DialogContent>
        </DialogPositioner>
      </Portal>
    </DialogRoot>
  );
}

function ViewerImage({
  item,
  onAspectRatio,
  privateContent,
}: {
  item: ImageViewerItem;
  privateContent?: boolean;
  onAspectRatio: (ratio: number) => void;
}) {
  const [state, setState] = useState<'loading' | 'loaded' | 'error'>(
    item.src ? 'loading' : 'error',
  );

  return (
    <>
      {state === 'loaded' ? null : (
        <span className={styles.message}>
          <output>
            {state === 'error' ? '이미지를 표시하지 못했어요.' : '이미지를 불러오고 있어요.'}
          </output>
        </span>
      )}
      {item.src && state !== 'error' ? (
        <img
          src={item.src}
          alt={item.alt}
          className={styles.image}
          referrerPolicy={privateContent ? 'no-referrer' : undefined}
          draggable={false}
          onLoad={(event) => {
            const { naturalWidth, naturalHeight } = event.currentTarget;

            if (naturalWidth > 0 && naturalHeight > 0) {
              onAspectRatio(naturalWidth / naturalHeight);
            }
            setState('loaded');
          }}
          onError={() => {
            setState('error');
            item.onError?.();
          }}
        />
      ) : null}
    </>
  );
}
