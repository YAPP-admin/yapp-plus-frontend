/** 소모임 주차별 활동 상태를 표시합니다. 주차와 도장 상태는 상위 입력을 따릅니다. */
import { Box, Grid, HStack, Skeleton, VisuallyHidden, VStack } from '@seed-design/react';
import { ActionButton, ResultSection, Text } from '@yapp-plus/ui';
import { useId, type ReactNode } from 'react';
import { MoimPost } from '@/features/moim-post';
import { skeletonPlaceholder } from '@/shared/ui/skeleton.css';
import type { StudyActivityWeek, StudyCertificationPost } from '../model/study-activity';
import { StudyCertManagement } from './study-cert-management';
import doneStamp from './stamp-done.png';
import noneStamp from './stamp-none.png';
import * as styles from './study-activity.css';

const STAMP_LABELS = {
  done: '활동 인증 완료',
  none: '활동 인증 없음',
  pending: '활동 인증 대기',
} as const;

/** 첫 조회 중 활동 도장과 첫 인증 글의 자리를 표시합니다. */
export function StudyActivityLoading() {
  return (
    <Box as="section" aria-busy="true" aria-label="활동 기록을 불러오고 있어요">
      <VStack aria-hidden="true" gap="x4" px="x5" pt="x5" pb="x6">
        <Skeleton className={skeletonPlaceholder} width="80px" height="lineHeight.t5" />
        <HStack justify="space-between">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton
              key={index}
              className={skeletonPlaceholder}
              width="36px"
              height="36px"
              radius="full"
            />
          ))}
        </HStack>
      </VStack>
      <VStack aria-hidden="true" className={styles.section} gap="x3" px="x5" py="x4">
        <Skeleton className={skeletonPlaceholder} width="56px" height="lineHeight.t5" />
        <HStack align="center" gap="x2_5">
          <Skeleton className={skeletonPlaceholder} width="36px" height="36px" radius="full" />
          <VStack gap="x1">
            <Skeleton className={skeletonPlaceholder} width="72px" height="lineHeight.t4" />
            <Skeleton className={skeletonPlaceholder} width="104px" height="lineHeight.t3" />
          </VStack>
        </HStack>
        <Skeleton className={skeletonPlaceholder} width="70%" height="lineHeight.t4" />
      </VStack>
    </Box>
  );
}

/** 상위가 활동 데이터와 탐색을 소유합니다. 작성 권한이 있어도 작성 동작이 없으면 준비 중으로 표시합니다. */
export type StudyActivityProps = {
  studyId: string;
  weeks: readonly StudyActivityWeek[];
  posts: readonly StudyCertificationPost[];
  canCreateCertification: boolean;
  onCreateCertification?: (target: { studyId: string; weekId: string }) => void;
  onOpenPost?: (postId: string) => void;

  /** 미리보기 로드 실패 시 목록에서 새 읽기 주소를 받습니다. */
  onPreviewError?: () => void;

  /** 추가 조회 상태와 조작을 게시물 목록 뒤에 표시합니다. */
  pagination?: ReactNode;

  /** 제공한 경우 본인 인증 중 삭제 허용된 게시물의 최종 확인만 전달합니다. */
  onDeletePost?: (postId: string) => void;

  /** 삭제 요청 중인 글의 확인창만 잠급니다. */
  deletingPostId?: string;

  /** 본인 인증 중 수정이 허용된 게시물의 ID만 전달합니다. */
  onEditPost?: (postId: string) => void;
};

/** 주차와 게시물 순서는 입력을 따르며 다른 소모임이나 없는 주차의 게시물은 제외합니다. */
export function StudyActivity({
  studyId,
  weeks,
  posts,
  onOpenPost,
  onPreviewError,
  onDeletePost,
  deletingPostId,
  onEditPost,
  canCreateCertification,
  onCreateCertification,
  pagination,
}: StudyActivityProps) {
  const preparationId = useId();
  const currentWeek = weeks.find((week) => week.isCurrent);
  const groups = posts.reduce((grouped, post) => {
    const week = weeks.find((item) => item.id === post.weekId);

    if (post.studyId === studyId && week) {
      const group = grouped.get(week.id);

      if (group) {
        group.posts.push(post);
      } else {
        grouped.set(week.id, { week, posts: [post] });
      }
    }

    return grouped;
  }, new Map<string, { week: StudyActivityWeek; posts: StudyCertificationPost[] }>());

  return (
    <>
      <VStack as="section" gap="x4" px="x5" pt="x5" pb="x6">
        <Text as="h2" textStyle="t5Bold">
          활동 기록
        </Text>
        <Grid
          as="ol"
          columns="repeat(auto-fit, minmax(46px, 1fr))"
          width="full"
          p="0"
          m="0"
          className={styles.weeks}
        >
          {weeks.map((week) => (
            <VStack as="li" align="center" gap="x1_5" minWidth="0" key={week.id}>
              {week.stamp === 'pending' ? (
                <span className={styles.pending} aria-hidden="true" />
              ) : (
                <img
                  src={week.stamp === 'done' ? doneStamp : noneStamp}
                  className={week.stamp === 'none' ? styles.emptyStamp : undefined}
                  width="36"
                  height="36"
                  alt=""
                />
              )}
              <Text
                as="span"
                textStyle={week.isCurrent ? 't2Bold' : 't2Medium'}
                color={week.isCurrent ? 'fg.neutral' : 'fg.neutralSubtle'}
              >
                {week.isCurrent ? '이번 주' : week.label}
              </Text>
              <VisuallyHidden>
                {week.isCurrent ? ` ${week.weekLabel}` : ''} {STAMP_LABELS[week.stamp]}
              </VisuallyHidden>
            </VStack>
          ))}
        </Grid>
      </VStack>
      {groups.size === 0 ? (
        <div className={styles.section}>
          <ResultSection size="medium" title="아직 등록된 활동 인증이 없어요." />
        </div>
      ) : (
        Array.from(groups.values()).map(({ week, posts: weekPosts }) => (
          <Box as="section" className={styles.section} key={week.id}>
            <Box px="x5" py="x4" className={styles.heading}>
              <Text as="h3" textStyle="t5Bold">
                {week.weekLabel}
              </Text>
            </Box>
            {weekPosts.map((post) => (
              <MoimPost
                key={post.id}
                post={post}
                variant="list"
                lazyPreview={post !== posts[0] && post !== posts[1]}
                onPhotoError={onPreviewError}
                onOpenPost={onOpenPost}
                management={
                  <StudyCertManagement
                    post={post}
                    variant="list"
                    onDeletePost={onDeletePost}
                    deletingPostId={deletingPostId}
                    onEditPost={onEditPost}
                  />
                }
              />
            ))}
          </Box>
        ))
      )}
      {pagination}
      {canCreateCertification && (
        <VStack px="x5" py="x3" gap="x2" className={styles.footer}>
          {!onCreateCertification && (
            <Text id={preparationId} as="p" textStyle="t3Regular" color="fg.neutralMuted">
              활동 인증 등록은 아직 준비 중이에요.
            </Text>
          )}
          <ActionButton
            type="button"
            variant="brandSolid"
            className={styles.submit}
            disabled={!currentWeek || !onCreateCertification}
            aria-describedby={onCreateCertification ? undefined : preparationId}
            onClick={() => {
              if (currentWeek) {
                onCreateCertification?.({ studyId, weekId: currentWeek.id });
              }
            }}
          >
            인증하기
          </ActionButton>
        </VStack>
      )}
    </>
  );
}
