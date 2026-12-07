/** 사진 표시는 공통 뷰어가, 선택·닫기와 이력 수명은 호출 화면이 소유합니다. */
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import {
  AnimatePresence,
  LayoutGroup,
  MotionConfig,
  motion,
  usePresence,
  useReducedMotion,
  type Transition,
} from 'motion/react';
import '@seed-design/css/recipes/dialog.css';
import {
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
  return (
    <AnimatePresence>
      {item ? (
        <OpenImageViewer
          key="viewer"
          items={items}
          index={index}
          item={item}
          navigation={navigation}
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
}: {
  items: ImageViewerItem[];
  index: number;
  item: ImageViewerItem;
  navigation: ImageViewerNavigation;
}) {
  const [isPresent, safeToRemove] = usePresence();
  const reducedMotion = useReducedMotion();
  const [dialogOpen, setDialogOpen] = useState(true);
  // 퇴장 중 남아 있던 같은 사진 뷰어가 재사용되면 닫힌 Dialog도 다시 엽니다.
  if (isPresent && !dialogOpen) {
    setDialogOpen(true);
  }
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
      open={dialogOpen}
      closeOnInteractOutside={false}
      onOpenChange={(open) => {
        if (!open) {
          closeViewer();
        }
      }}
    >
      <Portal>
        <DialogPositioner className={styles.positioner}>
          <DialogBackdrop asChild className={styles.backdrop}>
            <motion.div
              initial="hidden"
              animate={isPresent ? 'visible' : 'hidden'}
              exit="hidden"
              variants={{ hidden: { opacity: 0 }, visible: { opacity: 1 } }}
              onAnimationComplete={(definition) => {
                // 공유 이미지의 중첩 exit 대기와 무관하게 표면 퇴장이 끝나면 Dialog를 정리합니다.
                if (definition === 'hidden' && !isPresent) {
                  setDialogOpen(false);
                  safeToRemove?.();
                }
              }}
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
              initial={reducedMotion ? { opacity: 0 } : false}
              animate={{ opacity: 1 }}
              exit={{ opacity: reducedMotion ? 0 : 1 }}
              transition={{ duration: 0.12 }}
            >
              <div className={styles.viewport}>
                <span className={styles.imageArea}>
                  {/* 사진 복귀와 검은 표면의 퇴장을 분리해 표면 전환이 닫기 수명을 결정합니다. */}
                  <AnimatePresence mode="popLayout">
                    {isPresent ? (
                      <motion.span
                        key={item.id}
                        layoutId={reducedMotion ? undefined : `${item.id}:frame`}
                        layoutCrossfade={false}
                        className={styles.imageSurface}
                        style={{ aspectRatio, width: `min(100cqw, ${100 * aspectRatio}cqh)` }}
                      >
                        <motion.span
                          layoutId={reducedMotion ? undefined : `${item.id}:image`}
                          layoutCrossfade={false}
                          className={styles.imageContent}
                          style={{ aspectRatio }}
                        >
                          <ViewerImage
                            key={`${item.id}:${item.src}`}
                            item={item}
                            onAspectRatio={(ratio) => setLoadedRatio({ imageId: item.id, ratio })}
                          />
                        </motion.span>
                      </motion.span>
                    ) : null}
                  </AnimatePresence>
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
}: {
  item: ImageViewerItem;
  onAspectRatio: (ratio: number) => void;
}) {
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
          onLoad={(event) => {
            const { naturalWidth, naturalHeight } = event.currentTarget;
            if (naturalWidth > 0 && naturalHeight > 0) {
              onAspectRatio(naturalWidth / naturalHeight);
            }
            setState('loaded');
          }}
          onError={() => setState('error')}
        />
      ) : null}
    </>
  );
}
