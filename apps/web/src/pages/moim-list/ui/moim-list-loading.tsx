/** 모임의 조회 상태와 서버 조회가 없는 번개 준비 화면을 구분해 표시합니다. */
import { HStack, Skeleton, VStack } from '@seed-design/react';
import { Text } from '@yapp-plus/ui';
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

/** 번개 필터의 만들기 버튼과 유형 선택은 목록이 계속 제공합니다. */
export function FlashPreparation() {
  return (
    <VStack className={styles.preparation} align="center" justify="center" grow gap="x5" pb="x3_5">
      <img
        className={styles.preparationImage}
        src="/images/community/graphic-construction.png"
        width="148"
        height="104"
        alt=""
      />
      <Text as="p" textStyle="t5Regular" color="fg.neutralSubtle">
        번개는 아직 준비 중이에요.
      </Text>
    </VStack>
  );
}
