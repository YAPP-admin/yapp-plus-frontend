/** 상위 목록에서 선택한 활동 인증과 해당 게시물의 관리 메뉴를 조합합니다. */
import { IconChevronLeftLine } from '@karrotmarket/react-monochrome-icon';
import { Grid } from '@seed-design/react';
import { ActionButton, Icon, Text } from '@yapp-plus/ui';
import { MoimPost, type MoimPostProps } from '@/features/moim-post';
import type { StudyCertificationPost } from '../model/study-activity';
import { StudyCertManagement } from './study-cert-management';
import * as styles from './study-detail-page.css';

type Props = {
  /** 개발 조합부에서 게시물별 반응을 공급합니다. */
  reactions?: React.ReactNode;
  post: StudyCertificationPost;
  onPhotoError?: MoimPostProps['onPhotoError'];
  onPhotoLoad?: MoimPostProps['onPhotoLoad'];
  onBack: () => void;
  onDeletePost?: (postId: string) => void;

  /** 삭제 요청 중인 글의 확인창만 잠급니다. */
  deletingPostId?: string;

  /** 본인 인증 중 수정이 허용된 게시물의 ID만 전달합니다. */
  onEditPost?: (postId: string) => void;
};

/** 글이 준비되기 전에도 뒤로가기를 제공합니다. */
export function StudyCertHeader({
  post,
  onBack,
  onDeletePost,
  deletingPostId,
  onEditPost,
}: Pick<Props, 'onBack' | 'deletingPostId' | 'onDeletePost' | 'onEditPost'> & {
  post?: StudyCertificationPost;
}) {
  return (
    <Grid
      as="header"
      aria-label="활동 인증"
      columns="44px 1fr 44px"
      align="center"
      className={styles.header}
    >
      <ActionButton
        type="button"
        variant="ghost"
        layout="iconOnly"
        size="medium"
        aria-label="뒤로가기"
        onClick={onBack}
      >
        <Icon svg={<IconChevronLeftLine />} />
      </ActionButton>
      <Text as="h2" textStyle="t6Bold">
        활동 인증
      </Text>
      {post && (
        <StudyCertManagement
          post={post}
          variant="detail"
          onDeletePost={onDeletePost}
          deletingPostId={deletingPostId}
          onEditPost={onEditPost}
        />
      )}
    </Grid>
  );
}

/** 삭제 확정과 단순 복귀를 구분하며 목록 상태는 상위가 유지합니다. */
export function StudyCertDetail({ reactions, onPhotoError, onPhotoLoad, ...header }: Props) {
  return (
    <>
      <StudyCertHeader {...header} />
      <MoimPost
        reactions={reactions}
        post={header.post}
        variant="detail"
        onPhotoError={onPhotoError}
        onPhotoLoad={onPhotoLoad}
      />
    </>
  );
}
