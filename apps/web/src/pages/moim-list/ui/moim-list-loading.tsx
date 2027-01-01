/** 모임 목록의 필터와 조회 단계에 맞게 스켈레톤을 표시합니다. */
import { HStack, Skeleton, VStack } from '@seed-design/react';
import { skeletonPlaceholder } from '@/shared/ui/skeleton.css';
import type { MoimFilter } from '../model/moim-list';
import * as styles from './moim-list-page.css';

/** 필터 아래에는 세 행을, 다음 페이지 조회 중에는 기존 목록 아래에 한 행을 표시합니다. */
export function MoimListLoading({ filter, more = false }: { filter: MoimFilter; more?: boolean }) {
  return (
    <section
      aria-busy="true"
      aria-label={more ? '모임을 더 불러오고 있어요' : '모임을 불러오고 있어요'}
    >
      {Array.from({ length: more ? 1 : 3 }, (_, index) => (
        <div key={index} className={styles.cardLayout} aria-hidden="true">
          <Skeleton className={skeletonPlaceholder} width="72px" height="72px" radius="8" />
          <VStack gap="x1" className={styles.summary}>
            <HStack gap="x1_5">
              {filter === 'all' && (
                <Skeleton className={skeletonPlaceholder} width="44px" height="20px" />
              )}
              <Skeleton className={skeletonPlaceholder} width="48px" height="20px" />
            </HStack>
            <Skeleton className={skeletonPlaceholder} width="65%" height="lineHeight.t5" />
            <Skeleton className={skeletonPlaceholder} width="85%" height="lineHeight.t3" />
            <HStack justify="space-between">
              <Skeleton className={skeletonPlaceholder} width="50%" height="lineHeight.t2" />
              <Skeleton className={skeletonPlaceholder} width="20%" height="lineHeight.t2" />
            </HStack>
          </VStack>
        </div>
      ))}
    </section>
  );
}
