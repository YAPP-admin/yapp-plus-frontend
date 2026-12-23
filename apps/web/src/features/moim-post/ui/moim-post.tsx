/** 모임 게시물의 표시를 담당하며 반응·관리 동작과 화면 이동은 상위에서 조합합니다. */
import type { ReactNode } from 'react';
import { Avatar, HStack, VStack, VisuallyHidden } from '@seed-design/react';
import { Badge, Text } from '@yapp-plus/ui';
import { getPositionProfileImage } from '@/shared/lib/position-profile-image';
import { PostPhotos } from './post-photos';
import * as styles from './moim-post.css';

/** 시각과 주차는 상위에서 정한 표시값을 사용하고 사진은 입력 순서와 원본 주소를 보존합니다. */
export type MoimPostData = {
  id: string;
  author: { name: string; profileImageSrc: string };
  createdAtLabel: string;
  body: string;
  photos: readonly { src: string; alt: string }[];

  /** 미리보기 이미지가 없을 때 목록에 표시할 전체 사진 수입니다. */
  photoCount?: number;
  likeCount: number;
  commentCount: number;
  isMine: boolean;
  canEdit: boolean;
  canDelete: boolean;
} & (
  | { kind: 'certification'; studyId: string; weekId: string; weekLabel: string }
  | { kind: 'memory'; flashId: string }
);

/** 사진 선택은 전체보기의 0부터 시작하는 위치를 알립니다. 관리 슬롯은 허용된 동작만 담아 전달합니다. */
export type MoimPostProps = {
  post: MoimPostData;
  onSelectPhoto?: (selection: { postId: string; index: number }) => void;

  /** 상세 사진을 불러오지 못했을 때 상위에 알립니다. */
  onPhotoError?: (index: number) => void;

  /** 다시 받은 사진의 로드 성공을 상위에 알립니다. */
  onPhotoLoad?: (index: number) => void;
  reactions?: ReactNode;
  management?: ReactNode;
} & (
  | { variant: 'list'; onOpenPost?: (postId: string) => void }
  | { variant: 'detail'; onOpenPost?: never }
);

/** 목록은 이동 콜백이 제공될 때 카드 전체로 상세를 열고, 상세는 인증에만 주차를 표시합니다. */
export function MoimPost({
  post,
  variant,
  onOpenPost,
  onSelectPhoto,
  onPhotoError,
  onPhotoLoad,
  reactions,
  management,
}: MoimPostProps) {
  const { author, createdAtLabel, body, photos, likeCount, commentCount } = post;
  const detail = variant === 'detail';
  const title = `${author.name}님의 ${post.kind === 'certification' ? '활동 인증' : '번개 기록'}`;

  return (
    <VStack
      as="article"
      aria-label={title}
      gap="x3"
      width="full"
      minWidth="0"
      bg="bg.layerDefault"
      className={styles.post}
      px={detail ? 'x4' : 'x5'}
      pt={detail ? 'x3_5' : 'x5'}
      pb="x5"
    >
      <HStack align="center" gap="x2_5">
        <Avatar.Root key={author.profileImageSrc} size="36">
          <Avatar.Image src={author.profileImageSrc} alt="" />
          <Avatar.Fallback>
            {author.profileImageSrc.startsWith('https:') ? (
              <img src={getPositionProfileImage(null)} alt="" className={styles.image} />
            ) : (
              author.name.slice(0, 1)
            )}
          </Avatar.Fallback>
        </Avatar.Root>
        <VStack gap="x0_5" minWidth="0" flexGrow={1}>
          <Text textStyle="t4Bold">{author.name}</Text>
          <Text textStyle="t3Regular" color="fg.neutralSubtle">
            {createdAtLabel}
          </Text>
        </VStack>
        {detail && post.kind === 'certification' && (
          <Badge tone="neutral" variant="weak">
            {post.weekLabel}
          </Badge>
        )}
        {onOpenPost && (
          <button
            type="button"
            aria-label={`${title} 상세 보기`}
            className={styles.openPost}
            onClick={() => onOpenPost(post.id)}
          />
        )}
        {post.isMine && (post.canEdit || post.canDelete) && management && (
          <div className={styles.control}>{management}</div>
        )}
      </HStack>
      {photos.length > 0 && (
        <PostPhotos
          key={post.id}
          post={post}
          variant={variant}
          onSelectPhoto={onSelectPhoto}
          onPhotoError={onPhotoError}
          onPhotoLoad={onPhotoLoad}
        />
      )}
      {photos.length === 0 && !detail && (post.photoCount ?? 0) > 0 && (
        <Text as="p" textStyle="t3Regular" color="fg.neutralSubtle">
          사진 {post.photoCount}장
        </Text>
      )}
      {body && (
        <Text as="p" textStyle={detail ? 't5Regular' : 't4Regular'} className={styles.body}>
          {body}
        </Text>
      )}
      {reactions == null ? (
        <HStack gap="x3" color="fg.neutralSubtle">
          <Text textStyle="t3Regular" className={styles.likes}>
            <VisuallyHidden>좋아요 </VisuallyHidden>
            {likeCount}
          </Text>
          <Text textStyle="t3Regular" className={styles.comments}>
            <VisuallyHidden>댓글 </VisuallyHidden>
            {commentCount}
          </Text>
        </HStack>
      ) : (
        <div className={styles.control}>{reactions}</div>
      )}
    </VStack>
  );
}
