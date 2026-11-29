import { Box, Skeleton, VStack, VisuallyHidden } from '@seed-design/react';

/** 현황과 명단 조회 중 스켈레톤과 스크린 리더용 안내를 제공합니다. */
export function SettlementStatusSkeleton() {
  return (
    <VStack gap="x3" p="x5">
      <VisuallyHidden asChild>
        <output>정산 현황을 불러오고 있어요.</output>
      </VisuallyHidden>
      <Box aria-hidden="true">
        <Skeleton width="full" height="160px" radius="8" />
      </Box>
    </VStack>
  );
}
