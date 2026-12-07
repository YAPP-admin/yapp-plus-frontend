/** SEED 메뉴로 사진에 연결된 외부 링크를 표시합니다. */
import type { RefObject } from 'react';
import { Menu } from '@seed-design/react';
import '@seed-design/css/recipes/menu.css';
import '@seed-design/css/recipes/menu-item.css';
import { IconDot3VerticalLine } from '@karrotmarket/react-monochrome-icon';
import { ActionButton, Icon } from '@yapp-plus/ui';
import * as styles from './image-viewer.css';

/** 열린 Dialog 내부에 링크 메뉴를 배치하고 닫기 입력의 중복 처리를 막습니다. */
export function ImageViewerMenu({
  href,
  triggerHidden,
  open,
  onOpenChange,
  container,
}: {
  href: string;
  triggerHidden: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  container: RefObject<HTMLDivElement | null>;
}) {
  return (
    <div className={styles.linkMenu}>
      <Menu.Root
        open={open}
        onOpenChange={(next, details) => {
          // 바깥 클릭은 뷰어의 오버레이가 닫으므로 SEED에서 중복으로 닫지 않습니다.
          if (details?.reason !== 'interactOutside') {
            onOpenChange(next);
          }
        }}
        placement="bottom-end"
        gutter={8}
        strategy="fixed"
      >
        <Menu.Trigger asChild>
          <ActionButton
            hidden={triggerHidden}
            type="button"
            variant="ghost"
            layout="iconOnly"
            className={styles.control}
            aria-label="이미지 메뉴"
          >
            <Icon svg={<IconDot3VerticalLine />} color="palette.staticWhite" />
          </ActionButton>
        </Menu.Trigger>
        {open ? (
          <Menu.Positioner container={container} className={styles.menuPositioner}>
            <Menu.Content data-seed-color-mode="dark-only" aria-label="이미지 링크">
              <Menu.Group>
                <Menu.Item asChild>
                  <a
                    aria-label="연결된 링크 열기"
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Menu.ItemBody>
                      <Menu.ItemLabel>연결된 링크 열기</Menu.ItemLabel>
                    </Menu.ItemBody>
                  </a>
                </Menu.Item>
              </Menu.Group>
            </Menu.Content>
          </Menu.Positioner>
        ) : null}
      </Menu.Root>
    </div>
  );
}
