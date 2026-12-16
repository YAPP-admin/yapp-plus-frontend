/** 소모임 주차별 활동 상태를 표시합니다. 주차와 도장 상태는 상위 입력을 따릅니다. */
import { Box, Grid, VisuallyHidden, VStack } from '@seed-design/react';
import { ActionButton, ResultSection, Text } from '@yapp-plus/ui';
import { MoimPost } from '@/features/moim-post';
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

/** 상위가 검수 입력과 탐색을 소유하며 인증 진입에는 현재 소모임과 이번 주 ID를 전달합니다. */
export type StudyActivityProps = {
  studyId: string;
  weeks: readonly StudyActivityWeek[];
  posts: readonly StudyCertificationPost[];
  canCreateCertification: boolean;
  onCreateCertification: (target: { studyId: string; weekId: string }) => void;
  onOpenPost: (postId: string) => void;
  /** 제공한 경우 본인 인증 중 삭제 허용된 게시물의 최종 확인만 전달합니다. */
  onDeletePost?: (postId: string) => void;
  /** 본인 인증 중 수정이 허용된 게시물의 ID만 전달합니다. */
  onEditPost?: (postId: string) => void;
};

/** 주차와 게시물 순서는 입력을 따르며 다른 소모임이나 없는 주차의 게시물은 제외합니다. */
export function StudyActivity({
  studyId,
  weeks,
  posts,
  onOpenPost,
  onDeletePost,
  onEditPost,
  canCreateCertification,
  onCreateCertification,
}: StudyActivityProps) {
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
                onOpenPost={onOpenPost}
                management={
                  <StudyCertManagement
                    post={post}
                    variant="list"
                    onDeletePost={onDeletePost}
                    onEditPost={onEditPost}
                  />
                }
              />
            ))}
          </Box>
        ))
      )}
      {canCreateCertification && (
        <Box px="x5" py="x3" className={styles.footer}>
          <ActionButton
            type="button"
            variant="brandSolid"
            className={styles.submit}
            disabled={!currentWeek}
            onClick={() => {
              if (currentWeek && canCreateCertification) {
                onCreateCertification({ studyId, weekId: currentWeek.id });
              }
            }}
          >
            인증하기
          </ActionButton>
        </Box>
      )}
    </>
  );
}
