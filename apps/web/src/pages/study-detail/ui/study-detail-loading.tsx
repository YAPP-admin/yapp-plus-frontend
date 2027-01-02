/** 소모임과 인증 글 상세의 조회 영역만 채우고 뒤로가기는 실제 헤더에 맡깁니다. */
import { HStack, Skeleton, VStack } from '@seed-design/react';
import { skeletonPlaceholder } from '@/shared/ui/skeleton.css';
import { StudyDetailHeader } from './study-detail-page';
import { StudyCertHeader } from './study-cert-detail';

/** 참여자 조회 전에는 조작할 수 없는 탭과 명단의 윤곽만 표시합니다. */
export function StudyDetailLoading({ onBack }: { onBack: () => void }) {
  return (
    <>
      <StudyDetailHeader onBack={onBack} />
      <section aria-busy="true" aria-label="소모임을 불러오고 있어요">
        <VStack aria-hidden="true">
          <Skeleton className={skeletonPlaceholder} width="full" height="180px" radius="0" />
          <VStack gap="x2" px="x5" pt="x3_5" pb="x4">
            <Skeleton className={skeletonPlaceholder} width="44px" height="20px" />
            <Skeleton className={skeletonPlaceholder} width="65%" height="lineHeight.t8" />
            <Skeleton className={skeletonPlaceholder} width="85%" height="lineHeight.t4" />
          </VStack>
          <HStack px="x4" py="x3" justify="space-around">
            <Skeleton className={skeletonPlaceholder} width="48px" height="lineHeight.t5" />
            <Skeleton className={skeletonPlaceholder} width="64px" height="lineHeight.t5" />
          </HStack>
          <VStack px="x5" pt="x5" gap="x3">
            <Skeleton className={skeletonPlaceholder} width="104px" height="lineHeight.t5" />
            {Array.from({ length: 3 }, (_, index) => (
              <HStack key={index} align="center" gap="x3">
                <Skeleton
                  className={skeletonPlaceholder}
                  width="40px"
                  height="40px"
                  radius="full"
                />
                <VStack gap="x0_5">
                  <Skeleton className={skeletonPlaceholder} width="64px" height="lineHeight.t4" />
                  <Skeleton className={skeletonPlaceholder} width="84px" height="lineHeight.t3" />
                </VStack>
              </HStack>
            ))}
          </VStack>
        </VStack>
      </section>
    </>
  );
}

/** 인증 글 첫 조회와 사진 주소 갱신 중 본문을 예약합니다. 상위에 헤더가 있으면 onBack을 생략합니다. */
export function StudyCertLoading({ onBack }: { onBack?: () => void }) {
  return (
    <>
      {onBack && <StudyCertHeader onBack={onBack} />}
      <section aria-busy="true" aria-label="활동 인증을 불러오고 있어요">
        <VStack aria-hidden="true" px="x4" pt="x3_5" pb="x5" gap="x3">
          <HStack gap="x2_5" align="center">
            <Skeleton className={skeletonPlaceholder} width="36px" height="36px" radius="full" />
            <VStack gap="x0_5" grow>
              <Skeleton className={skeletonPlaceholder} width="64px" height="lineHeight.t4" />
              <Skeleton className={skeletonPlaceholder} width="104px" height="lineHeight.t3" />
            </VStack>
            <Skeleton className={skeletonPlaceholder} width="44px" height="20px" />
          </HStack>
          <Skeleton className={skeletonPlaceholder} width="full" height="260px" radius="8" />
          <Skeleton className={skeletonPlaceholder} width="85%" height="lineHeight.t5" />
          <HStack gap="x3">
            <Skeleton className={skeletonPlaceholder} width="36px" height="lineHeight.t3" />
            <Skeleton className={skeletonPlaceholder} width="36px" height="lineHeight.t3" />
          </HStack>
        </VStack>
      </section>
    </>
  );
}
