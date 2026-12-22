/** 회식별 정산 목록과 요약을 조회합니다. 정산자에게 0으로 내려오는 myAmount를 청구액으로 사용하지 않습니다. */
import {
  infiniteQueryOptions,
  useSuspenseInfiniteQuery,
  useSuspenseQueries,
} from '@tanstack/react-query';
import { Suspense } from 'react';
import type { FallbackProps } from 'react-error-boundary';
import { z } from 'zod';
import {
  listInfiniteOptions,
  summaryOptions,
  detailOptions,
  zSettlementListResponse,
  zSettlementListItemResponse,
  zSettlementSummaryResponse,
} from '@yapp-plus/api/generated';
import { ActionButton } from '@yapp-plus/ui';
import { ErrorState } from '@/shared/ui/error-state';
import { LocalErrorBoundary } from '@/shared/ui/local-error-boundary';
import { useDiningAccess } from '../model/dining-query';
import { DiningSettlementSection } from './dining-settlement-section';

const LIST_SCHEMA = zSettlementListResponse.extend({
  items: zSettlementListItemResponse
    .required({ creatorName: true, participantCount: true })
    .extend({
      settlementId: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
    })
    .array(),
});
const SUMMARY_SCHEMA = zSettlementSummaryResponse.pick({ perPersonAmount: true }).extend({
  perPersonAmount: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
});

type DiningSettlementProps = {
  diningId: string;
  settlementOpen: boolean;
};

/** 투표 중에는 기존 정산 조회가 지연되거나 실패해도 참석 응답을 유지합니다. */
export function DiningLiveSettlements(props: DiningSettlementProps) {
  if (props.settlementOpen) {
    return <SettlementList {...props} />;
  }
  return (
    <LocalErrorBoundary key={props.diningId} fallbackRender={renderSettlementError}>
      <Suspense fallback={null}>
        <SettlementList {...props} />
      </Suspense>
    </LocalErrorBoundary>
  );
}

function renderSettlementError({ resetErrorBoundary }: FallbackProps) {
  return (
    <ErrorState
      variant="section"
      title="정산 내역을 불러오지 못했어요."
      onRetry={resetErrorBoundary}
    />
  );
}

function SettlementList({ diningId, settlementOpen }: DiningSettlementProps) {
  const { apiOptions } = useDiningAccess();
  const generated = listInfiniteOptions({
    ...apiOptions,
    path: { afterpartyId: Number(diningId) },
  });
  const list = useSuspenseInfiniteQuery(
    infiniteQueryOptions({
      ...generated,
      queryFn: typeof generated.queryFn === 'function' ? generated.queryFn : undefined,
      initialPageParam: { path: { afterpartyId: Number(diningId) } },
      getNextPageParam: (page) => page.nextCursor ?? undefined,
    }),
  );
  const items = list.data.pages
    .flatMap((page) => LIST_SCHEMA.parse(page).items)
    .filter((item) => item.isMe || item.paymentStatus !== null);
  const ownItems = items.filter((item) => item.isMe);
  const payableItems = items.filter((item) => !item.isMe);
  const summaries = useSuspenseQueries({
    queries: ownItems.map((item) => ({
      ...summaryOptions({
        ...apiOptions,
        path: { afterpartyId: Number(diningId), settlementId: item.settlementId },
      }),
      select: (data: unknown) => SUMMARY_SCHEMA.parse(data),
    })),
  });
  const details = useSuspenseQueries({
    queries: payableItems.map((item) => ({
      ...detailOptions({
        ...apiOptions,
        path: { afterpartyId: Number(diningId), settlementId: item.settlementId },
      }),
      select: (data: unknown) => SUMMARY_SCHEMA.parse(data),
    })),
  });
  const amounts = new Map([
    ...ownItems.map(
      (item, index) => [item.settlementId, summaries[index]?.data.perPersonAmount] as const,
    ),
    ...payableItems.map(
      (item, index) => [item.settlementId, details[index]?.data.perPersonAmount] as const,
    ),
  ]);
  return (
    <>
      <DiningSettlementSection
        diningId={diningId}
        settlementOpen={settlementOpen}
        items={items.map((item) => {
          const chargeAmount = amounts.get(item.settlementId);
          if (chargeAmount === undefined) {
            throw new Error('정산 요약을 불러오지 못했어요.');
          }
          return {
            id: String(item.settlementId),
            payerName: item.creatorName,
            isMine: item.isMe,
            memberCount: item.participantCount,
            chargeAmount,
          };
        })}
      />
      {list.hasNextPage && (
        <ActionButton disabled={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>
          정산 더 보기
        </ActionButton>
      )}
      {list.isFetchNextPageError && (
        <p role="alert">다음 정산을 불러오지 못했어요. 다시 시도해 주세요.</p>
      )}
    </>
  );
}
