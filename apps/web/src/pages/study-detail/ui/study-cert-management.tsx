/** 목록과 상세에서 본인 인증의 수정·삭제 권한을 확인하고 같은 관리 메뉴를 제공합니다. */
import { useRef, useState } from 'react';
import { IconDot3VerticalLine } from '@karrotmarket/react-monochrome-icon';
import { Menu } from '@seed-design/react';
import '@seed-design/css/recipes/menu.css';
import '@seed-design/css/recipes/menu-item.css';
import { ActionButton, Icon } from '@yapp-plus/ui';
import { MoimPostDeleteDialog } from '@/features/moim-post';
import type { StudyCertificationPost } from '../model/study-activity';

type Props = {
  post: StudyCertificationPost;
  variant: 'list' | 'detail';
  onDeletePost?: (postId: string) => void;

  /** 삭제 요청 중인 글의 확인창만 잠급니다. */
  deletingPostId?: string;

  /** 본인 인증 중 수정이 허용된 게시물의 ID만 전달합니다. */
  onEditPost?: (postId: string) => void;
};

/** 대상이 바뀌거나 권한이 사라지면 열려 있던 메뉴와 확인창도 폐기합니다. */
export function StudyCertManagement({
  post,
  variant,
  onDeletePost,
  deletingPostId,
  onEditPost,
}: Props) {
  const edit = post.canEdit ? onEditPost : undefined;
  const remove = post.canDelete ? onDeletePost : undefined;

  if (!post.isMine || (!edit && !remove)) {
    return null;
  }

  return (
    <ManagementMenu
      key={`${post.id}:${post.canEdit}:${post.canDelete}`}
      post={post}
      variant={variant}
      onDeletePost={remove}
      deletingPostId={deletingPostId}
      onEditPost={edit}
    />
  );
}

function ManagementMenu({ post, variant, onDeletePost, deletingPostId, onEditPost }: Props) {
  const [confirming, setConfirming] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  return (
    <>
      <Menu.Root placement="bottom-end" strategy="fixed">
        <Menu.Trigger asChild>
          <ActionButton
            ref={triggerRef}
            type="button"
            aria-label="내 활동 인증 관리"
            variant="ghost"
            layout="iconOnly"
            size="medium"
          >
            <Icon svg={<IconDot3VerticalLine />} color="fg.neutralSubtle" />
          </ActionButton>
        </Menu.Trigger>
        <Menu.Positioner>
          <Menu.Content aria-label="활동 인증 관리">
            <Menu.ScrollArea>
              <Menu.Group>
                {onEditPost && (
                  <Menu.Item onClick={() => onEditPost(post.id)}>
                    <Menu.ItemBody>
                      <Menu.ItemLabel>수정</Menu.ItemLabel>
                    </Menu.ItemBody>
                  </Menu.Item>
                )}
                {onDeletePost && (
                  <Menu.Item
                    tone="critical"
                    onClick={() => {
                      // 닫히는 메뉴 항목 대신 관리 버튼으로 포커스를 복구합니다.
                      triggerRef.current?.focus({ preventScroll: true });
                      setConfirming(true);
                    }}
                  >
                    <Menu.ItemBody>
                      <Menu.ItemLabel>삭제</Menu.ItemLabel>
                    </Menu.ItemBody>
                  </Menu.Item>
                )}
              </Menu.Group>
            </Menu.ScrollArea>
          </Menu.Content>
        </Menu.Positioner>
      </Menu.Root>
      {onDeletePost && (
        <MoimPostDeleteDialog
          postId={post.id}
          title={variant === 'list' ? '인증 게시물을 삭제할까요?' : '활동 인증을 삭제할까요?'}
          open={confirming || deletingPostId === post.id}
          isPending={deletingPostId === post.id}
          onCancel={() => setConfirming(false)}
          onDeletePost={(id) => {
            setConfirming(false);
            onDeletePost(id);
          }}
        />
      )}
    </>
  );
}
