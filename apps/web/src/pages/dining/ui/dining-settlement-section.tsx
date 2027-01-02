/** 기존 정산은 투표 기한이 연장되어도 표시합니다. 등록과 역할별 수금 현황·송금 상세로 연결합니다. */
import { ActivityLink } from '@/app/navigation/activity-link';
import { Box, HStack, List, VStack } from '@seed-design/react';
import { useId } from 'react';
import { ActionButton, Badge, Text } from '@yapp-plus/ui';
import {
  empty,
  emptySection,
  footer,
  list,
  row,
  rowLink,
  rowTitle,
  section,
  title,
} from './dining-settlement-section.css';

/** 카드에 필요한 표시값입니다. API의 정산자 myAmount(0)를 청구액으로 해석하지 않습니다. */
export type DiningSettlementSummary = Readonly<{
  /** 같은 회식 안에서 카드를 식별하는 정산 ID입니다. */
  id: string;

  /** 정산을 등록한 회원의 표시 이름입니다. */
  payerName: string;

  /** 정산자 ID와 현재 회원 ID가 같을 때만 나 배지를 표시합니다. */
  isMine: boolean;

  /** 정산자를 포함한 전체 인원입니다. */
  memberCount: number;

  /** 정산자가 정한 1인 청구 금액(원)이며 총액·미송금 합계가 아닙니다. */
  chargeAmount: number;
}>;

/** 빈 상태와 작성 안내는 신규 정산이 가능할 때만 표시합니다. */
export function DiningSettlementSection({
  items,
  diningId,
  settlementOpen,
}: {
  settlementOpen: boolean;
  items: readonly DiningSettlementSummary[];
  diningId: string;
}) {
  if (!settlementOpen && items.length === 0) {
    return null;
  }

  return (
    <>
      <Box as="section" className={[section, items.length === 0 ? emptySection : ''].join(' ')}>
        <VStack gap="x2">
          <Text as="h2" textStyle="t5Bold">
            정산
          </Text>
          {settlementOpen && (
            <Text as="p" textStyle="t4Regular" color="fg.neutralMuted">
              계산한 사람이 정산을 요청할 수 있어요.
            </Text>
          )}
        </VStack>
        {items.length === 0 ? (
          <Text as="p" textStyle="t4Regular" color="fg.placeholder" className={empty}>
            아직 정산이 없어요
          </Text>
        ) : (
          <Box asChild m="0" p="0">
            <ul className={list} aria-label="정산 목록">
              {items.map((item) => (
                <List.Item key={item.id} className={row}>
                  <DiningSettlementRow item={item} diningId={diningId} />
                </List.Item>
              ))}
            </ul>
          </Box>
        )}
      </Box>
      {settlementOpen && (
        <Box as="footer" className={footer}>
          <ActionButton size="large" variant="brandSolid" asChild>
            <ActivityLink activityName="SettlementCreate" activityParams={{ diningId }}>
              정산 추가하기
            </ActivityLink>
          </ActionButton>
        </Box>
      )}
    </>
  );
}

function DiningSettlementRow({
  item,
  diningId,
}: {
  item: DiningSettlementSummary;
  diningId: string;
}) {
  const titleId = useId();
  const content = (
    <>
      <VStack gap="x0_5" flexGrow={1} minWidth="0">
        <HStack gap="x1" className={title}>
          <Text as="h3" id={titleId} textStyle="t5Bold" className={rowTitle}>
            {item.payerName}님 정산
          </Text>
          {item.isMine && (
            <Badge tone="neutral" variant="weak">
              나
            </Badge>
          )}
        </HStack>
        <Text as="p" textStyle="t4Regular" color="fg.neutralSubtle">
          총 {item.memberCount}명
        </Text>
      </VStack>
      <HStack gap="x1" flexShrink={0}>
        <Text textStyle="t5Bold" color="fg.neutral">
          {item.chargeAmount.toLocaleString('ko-KR')}원
        </Text>
        <img src="/images/settlement/chevron-right.svg" width={18} height={18} alt="" />
      </HStack>
    </>
  );

  if (!/^\d+$/.test(item.id)) {
    return (
      <HStack gap="x3" py="x3" width="full">
        {content}
      </HStack>
    );
  }

  return (
    <HStack asChild gap="x3" py="x3" width="full" className={rowLink}>
      <ActivityLink
        activityName={item.isMine ? 'SettlementStatus' : 'SettlementSend'}
        activityParams={item.isMine ? { diningId, settlementId: item.id } : { diningId }}
        aria-labelledby={titleId}
      >
        {content}
      </ActivityLink>
    </HStack>
  );
}
