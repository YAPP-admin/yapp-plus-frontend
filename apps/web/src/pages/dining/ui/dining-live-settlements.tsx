/** 회식별 정산 목록과 요약을 조회합니다. 정산자에게 0으로 내려오는 myAmount를 청구액으로 사용하지 않습니다. */
import {
  infiniteQueryOptions,
  useQueryClient,
  useInfiniteQuery,
  useSuspenseQueries,
  type InfiniteData,
} from '@tanstack/react-query';
import { Suspense } from 'react';
import type { FallbackProps } from 'react-error-boundary';
import { z } from 'zod';
import {
  listInfiniteOptions,
  type SettlementListResponse,
  summaryOptions,
  detailOptions,
  zSettlementListResponse,
  zSettlementListItemResponse,
  zSettlementSummaryResponse,
} from '@yapp-plus/api/generated';
import { ActionButton } from '@yapp-plus/ui';
import { shouldThrowQueryError, useThrowQueryError } from '@/shared/lib/query-error-policy';
import { useErrorBoundaryPolicy } from '@/shared/ui/error-boundary-policy';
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
  list: ReturnType<typeof useDiningSettlements>['list'];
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

function visibleSettlements({ pages }: InfiniteData<SettlementListResponse>) {
  return pages
    .flatMap((page) => LIST_SCHEMA.parse(page).items)
    .filter((item) => item.isMe || item.paymentStatus !== null);
}

function diningSettlementListOptions(
  afterpartyId: number,
  apiOptions: ReturnType<typeof useDiningAccess>['apiOptions'],
) {
  const path = { afterpartyId };
  const generated = listInfiniteOptions({ ...apiOptions, path });
  return infiniteQueryOptions({
    ...generated,
    queryFn: typeof generated.queryFn === 'function' ? generated.queryFn : undefined,
    initialPageParam: { path },
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    select: visibleSettlements,
  });
}

/** 뒤풀이 상세와 새로고침이 같은 정산 목록을 사용합니다. */
export function useDiningSettlements(diningId: string, enabled: boolean) {
  const client = useQueryClient();
  const { apiOptions } = useDiningAccess();
  const afterpartyId = Number(diningId);
  const list = useInfiniteQuery({
    ...diningSettlementListOptions(afterpartyId, apiOptions),
    enabled,
  });
  async function refresh() {
    const result = await list.refetch();
    await Promise.all(
      (result.data ?? []).map(({ settlementId, isMe }) => {
        const options = { ...apiOptions, path: { afterpartyId, settlementId } };
        const { queryKey } = isMe ? summaryOptions(options) : detailOptions(options);
        return client.invalidateQueries({ queryKey, exact: true });
      }),
    );
  }
  return { list, refresh };
}

function SettlementList({ list, ...props }: DiningSettlementProps) {
  const { shouldRethrow } = useErrorBoundaryPolicy();
  // 목록 구독은 상세에 남아 있으므로 이 영역의 재시도는 목록을 직접 갱신합니다.
  useThrowQueryError({
    error: shouldRethrow(list.error) ? list.error : null,
    isFetching: list.isFetching,
    data: null,
  });
  if (shouldThrowQueryError(list)) {
    return (
      <ErrorState
        variant="section"
        title="정산 내역을 불러오지 못했어요."
        onRetry={() => void list.refetch()}
      />
    );
  }
  if (!list.data) {
    return null;
  }
  return <SettlementItems {...props} list={list} items={list.data} />;
}

function SettlementItems({
  diningId,
  settlementOpen,
  list,
  items,
}: DiningSettlementProps & { items: ReturnType<typeof visibleSettlements> }) {
  const { apiOptions } = useDiningAccess();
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
  const { shouldRethrow } = useErrorBoundaryPolicy();
  const failure =
    summaries.find((query) => shouldThrowQueryError(query, shouldRethrow)) ??
    details.find((query) => shouldThrowQueryError(query, shouldRethrow));
  useThrowQueryError({ error: failure?.error, isFetching: false, data: failure?.data });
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
        <ActionButton disabled={list.isFetching} onClick={() => void list.fetchNextPage()}>
          정산 더 보기
        </ActionButton>
      )}
      {list.isFetchNextPageError && (
        <p role="alert">다음 정산을 불러오지 못했어요. 다시 시도해 주세요.</p>
      )}
    </>
  );
}
