/** 소모임 주차별 활동 상태를 표시합니다. 주차와 도장 상태는 상위 입력을 따릅니다. */
import { Box, Grid, VisuallyHidden, VStack } from '@seed-design/react';
import { ResultSection, Text } from '@yapp-plus/ui';
import { MoimPost } from '@/features/moim-post';
import type { StudyActivityWeek, StudyCertificationPost } from '../model/study-activity';
import doneStamp from './stamp-done.png';
import noneStamp from './stamp-none.png';
import * as styles from './study-activity.css';

const STAMP_LABELS = {
  done: '활동 인증 완료',
  none: '활동 인증 없음',
  pending: '활동 인증 대기',
} as const;

/** 주차와 게시물 순서는 입력을 따르며 다른 소모임이나 없는 주차의 게시물은 제외합니다. */
export function StudyActivity({
  studyId,
  weeks,
  posts,
  onOpenPost,
}: {
  studyId: string;
  weeks: readonly StudyActivityWeek[];
  posts: readonly StudyCertificationPost[];
  onOpenPost: (postId: string) => void;
}) {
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
              <MoimPost key={post.id} post={post} variant="list" onOpenPost={onOpenPost} />
            ))}
          </Box>
        ))
      )}
    </>
  );
}
