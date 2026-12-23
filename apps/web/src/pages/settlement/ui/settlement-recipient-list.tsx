/** 상태별 수금 명단과 오류·빈 목록·추가 조회를 표시합니다. */
import { POSITION_LABELS } from '@/shared/lib/position-label';
import { Avatar, Box, HStack, Skeleton, VStack } from '@seed-design/react';
import { ActionButton, Text } from '@yapp-plus/ui';
import { ErrorState } from '@/shared/ui/error-state';
import { getPositionProfileImage } from '@/shared/lib/position-profile-image';
import { useSettlementRecipients } from '../model/use-settlement-status';
import { SettlementStatusSkeleton } from './settlement-status-skeleton';
import * as statusStyles from './settlement-status-page.css';

/** 요약의 1인 금액을 표시하며 명단을 별도로 조회·페이지네이션합니다. */
export function SettlementRecipientList({
  diningId,
  settlementId,
  paymentStatus,
  perPersonAmount,
  completed,
}: {
  diningId: number;
  settlementId: number;
  paymentStatus: 'PAID' | 'UNPAID';
  perPersonAmount: number;
  completed: boolean;
}) {
  const emptyMessage =
    paymentStatus === 'PAID' ? '송금 완료한 사람이 없어요.' : '미송금한 사람이 없어요.';
  const recipientsQuery = useSettlementRecipients(diningId, settlementId, paymentStatus);
  if (recipientsQuery.isPending) {
    return <SettlementStatusSkeleton />;
  }
  if (recipientsQuery.isError && recipientsQuery.data === undefined) {
    return (
      <ErrorState
        variant="section"
        title="명단을 불러오지 못했어요."
        retryLabel="명단 다시 시도"
        onRetry={() => void recipientsQuery.refetch()}
      />
    );
  }
  return (
    <>
      {recipientsQuery.isFetchNextPageError && (
        <Box role="alert">
          <Text as="p">명단을 불러오지 못했어요.</Text>
          <ActionButton
            onClick={() => void recipientsQuery.fetchNextPage({ cancelRefetch: false })}
          >
            명단 다시 시도
          </ActionButton>
        </Box>
      )}
      {recipientsQuery.data?.length === 0 &&
        !recipientsQuery.hasNextPage &&
        !recipientsQuery.isFetchNextPageError && (
          <Text as="p" className={statusStyles.empty}>
            {completed && paymentStatus === 'UNPAID' ? '정산을 모두 받았어요' : emptyMessage}
          </Text>
        )}
      <VStack as="ul" gap="x3" m="0" p="0" className={statusStyles.list}>
        {recipientsQuery.data?.map((recipient) => (
          <HStack as="li" key={recipient.recipientId} align="center" gap="x3" minHeight="42px">
            <Avatar.Root key={recipient.position} size="42">
              <Avatar.Image src={getPositionProfileImage(recipient.position)} alt="" />
              <Avatar.Fallback>
                <Skeleton width="full" height="full" radius="full" />
              </Avatar.Fallback>
            </Avatar.Root>
            <VStack minWidth="0" flexGrow={1} gap="x0_5" className={statusStyles.wrap}>
              <Text textStyle="t4Bold">{recipient.name}</Text>
              <HStack gap="x2" flexWrap="wrap" className={statusStyles.meta}>
                {recipient.teamName && (
                  <Text textStyle="t3Medium" color="fg.neutralSubtle">
                    {recipient.teamName}
                  </Text>
                )}
                {recipient.position && (
                  <Text textStyle="t3Medium" color="fg.neutralSubtle">
                    {POSITION_LABELS[recipient.position]}
                  </Text>
                )}
              </HStack>
            </VStack>
            <VStack flexShrink={0} align="flex-end" gap="x0_5">
              <Text textStyle="t5Bold">{perPersonAmount.toLocaleString('ko-KR')}원</Text>
              {paymentStatus === 'PAID' && (
                <Text textStyle="t2Regular" color="fg.neutralSubtle">
                  완료
                </Text>
              )}
            </VStack>
          </HStack>
        ))}
      </VStack>
      {recipientsQuery.hasNextPage && (
        <ActionButton
          loading={recipientsQuery.isFetchingNextPage}
          disabled={recipientsQuery.isFetching}
          onClick={() => void recipientsQuery.fetchNextPage({ cancelRefetch: false })}
        >
          명단 더 보기
        </ActionButton>
      )}
    </>
  );
}
