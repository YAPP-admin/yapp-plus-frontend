/** 회식별 정산 목록과 요약을 조회합니다. 정산자에게 0으로 내려오는 myAmount를 청구액으로 사용하지 않습니다. */
import {
  infiniteQueryOptions,
  useSuspenseInfiniteQuery,
  useSuspenseQueries,
  type InfiniteData,
  type QueryClient,
} from '@tanstack/react-query';
import { Suspense } from 'react';
import type { FallbackProps } from 'react-error-boundary';
import { z } from 'zod';
import {
  listInfiniteOptions,
  listInfiniteQueryKey,
  type SettlementListResponse,
  summaryOptions,
  summaryQueryKey,
  detail1Options,
  detail1QueryKey,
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

const SETTLEMENT_LOAD_ERROR = '정산 내역을 불러오지 못했어요.';

/** 투표 중에는 기존 정산 조회가 지연되거나 실패해도 참석 응답을 유지합니다. */
export function DiningLiveSettlements(props: DiningSettlementProps) {
  if (props.settlementOpen) {
    return <SettlementItems {...props} />;
  }

  return (
    <LocalErrorBoundary key={props.diningId} fallbackRender={renderSettlementError}>
      <Suspense fallback={null}>
        <SettlementItems {...props} />
      </Suspense>
    </LocalErrorBoundary>
  );
}

function renderSettlementError({ resetErrorBoundary }: FallbackProps) {
  return (
    <ErrorState variant="section" title={SETTLEMENT_LOAD_ERROR} onRetry={resetErrorBoundary} />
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

/** 현재 뒤풀이에서 구독 중인 정산 목록과 금액을 갱신합니다. */
export async function refreshDiningSettlements(
  client: QueryClient,
  afterpartyId: number,
  apiOptions: ReturnType<typeof useDiningAccess>['apiOptions'],
) {
  const path = { afterpartyId };
  const queryKey = listInfiniteQueryKey({ ...apiOptions, path });
  await Promise.all([
    client.invalidateQueries({ queryKey, exact: true }, { cancelRefetch: false }),
    ...[summaryQueryKey, detail1QueryKey].map((getKey) => {
      // 생성 키에서 정산 ID만 빼고 현재 뒤풀이의 활성 금액 조회를 찾습니다.
      const [key] = getKey({ ...apiOptions, path: { ...path, settlementId: 0 } });
      const amountKey = [{ ...key, path }];

      return client.invalidateQueries({ queryKey: amountKey, type: 'active' });
    }),
  ]);
}

function SettlementItems({ diningId, settlementOpen }: DiningSettlementProps) {
  const { apiOptions } = useDiningAccess();
  const afterpartyId = Number(diningId);
  const list = useSuspenseInfiniteQuery(diningSettlementListOptions(afterpartyId, apiOptions));
  const amounts = useSuspenseQueries({
    queries: list.data.map(({ settlementId, isMe }) => {
      const options = { ...apiOptions, path: { afterpartyId, settlementId } };

      return {
        ...(isMe ? summaryOptions(options) : detail1Options(options)),
        select: (data: unknown) => SUMMARY_SCHEMA.parse(data).perPersonAmount,
      };
    }),
  });

  return (
    <>
      <DiningSettlementSection
        diningId={diningId}
        settlementOpen={settlementOpen}
        items={list.data.map((item, index) => {
          const chargeAmount = amounts[index]?.data;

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
