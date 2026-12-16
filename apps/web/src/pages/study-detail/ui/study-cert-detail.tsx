/** 상위 목록에서 선택한 활동 인증과 해당 게시물의 관리 메뉴를 조합합니다. */
import { IconChevronLeftLine } from '@karrotmarket/react-monochrome-icon';
import { Grid } from '@seed-design/react';
import { ActionButton, Icon, Text } from '@yapp-plus/ui';
import { MoimPost } from '@/features/moim-post';
import type { StudyCertificationPost } from '../model/study-activity';
import { StudyCertManagement } from './study-cert-management';
import * as styles from './study-detail-page.css';

type Props = {
  /** 개발 조합부에서 게시물별 반응을 공급합니다. */
  reactions?: React.ReactNode;
  post: StudyCertificationPost;
  onBack: () => void;
  onDeletePost?: (postId: string) => void;
  /** 본인 인증 중 수정이 허용된 게시물의 ID만 전달합니다. */
  onEditPost?: (postId: string) => void;
};

/** 삭제 확정과 단순 복귀를 구분하며 목록 상태는 상위가 유지합니다. */
export function StudyCertDetail({ reactions, post, onBack, onDeletePost, onEditPost }: Props) {
  return (
    <>
      <Grid as="header" columns="44px 1fr 44px" align="center" className={styles.header}>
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
        <StudyCertManagement
          post={post}
          variant="detail"
          onDeletePost={onDeletePost}
          onEditPost={onEditPost}
        />
      </Grid>
      <MoimPost reactions={reactions} post={post} variant="detail" />
    </>
  );
}
