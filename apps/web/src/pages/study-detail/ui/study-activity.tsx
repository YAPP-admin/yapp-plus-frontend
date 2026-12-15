/** 소모임 주차별 활동 상태를 표시합니다. 주차와 도장 상태는 상위 입력을 따릅니다. */
import { Grid, VisuallyHidden, VStack } from '@seed-design/react';
import { Text } from '@yapp-plus/ui';
import type { StudyActivityWeek } from '../model/study-activity';
import doneStamp from './stamp-done.png';
import noneStamp from './stamp-none.png';
import * as styles from './study-activity.css';

const STAMP_LABELS = {
  done: '활동 인증 완료',
  none: '활동 인증 없음',
  pending: '활동 인증 대기',
} as const;

/** 주차 순서와 도장 상태를 그대로 표시하며 선택 동작은 제공하지 않습니다. */
export function StudyActivity({ weeks }: { weeks: readonly StudyActivityWeek[] }) {
  return (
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
  );
}
