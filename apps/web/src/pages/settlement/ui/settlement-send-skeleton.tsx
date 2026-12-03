/** 송금 상세의 최초 조회 동안 요약과 카드 배치를 유지하고 로딩 상태를 안내합니다. */
import { HStack, VStack, Skeleton, VisuallyHidden } from '@seed-design/react';
import * as styles from './settlement-send-page.css';

/** 실제 정산 개수와 무관한 카드 두 개를 표시하며 장식 요소는 보조 기술에서 숨깁니다. */
export function SettlementSendSkeleton() {
  return (
    <>
      <VisuallyHidden asChild>
        <output>정산을 불러오고 있어요.</output>
      </VisuallyHidden>
      <VStack className={styles.body} aria-hidden="true">
        <VStack className={styles.section}>
          <Skeleton width="100px" height="lineHeight.t5" />
          <HStack className={styles.row}>
            <Skeleton width="160px" height="lineHeight.t8" />
            <Skeleton width="70px" height="lineHeight.t4" />
          </HStack>
          <Skeleton width="full" height="48px" radius="8" />
        </VStack>
        {Array.from({ length: 2 }, (_, placeholderIndex) => (
          <VStack className={styles.section} key={placeholderIndex}>
            <Skeleton width="55%" height="lineHeight.t5" />
            <Skeleton width="120px" height="lineHeight.t7" />
            <Skeleton width="full" height="68px" radius="8" />
            <Skeleton width="full" height="52px" radius="8" />
          </VStack>
        ))}
      </VStack>
    </>
  );
}
