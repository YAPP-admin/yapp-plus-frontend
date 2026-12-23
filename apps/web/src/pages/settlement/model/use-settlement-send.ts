/** 회식별 송금 대상 조회와 상태 변경을 생성 API에 연결합니다. 본인의 송금 상태 시각은 상세 응답을 사용합니다. */
import {
  infiniteQueryOptions,
  useMutation,
  useIsMutating,
  useQueryClient,
  useSuspenseInfiniteQuery,
  useSuspenseQueries,
  type InfiniteData,
} from '@tanstack/react-query';
import { z } from 'zod';
import {
  detailOptions,
  detailQueryKey,
  listInfiniteOptions,
  listInfiniteQueryKey,
  listQueryKey,
  paymentMutation,
  paymentMutationKey,
  summaryQueryKey,
  type SettlementListResponse,
  zSettlementListResponse,
  zSettlementListItemResponse,
  zSettlementDetailResponse,
} from '@yapp-plus/api/generated';
import { useNativeAuthSession } from '@/features/auth';
import { shouldThrowQueryError, useThrowQueryError } from '@/shared/lib/query-error-policy';
import { useErrorBoundaryPolicy } from '@/shared/ui/error-boundary-policy';

const SETTLEMENT_ID_SCHEMA = z.number().int().positive().max(Number.MAX_SAFE_INTEGER);
const SETTLEMENT_LIST_SCHEMA = zSettlementListResponse.extend({
  items: zSettlementListItemResponse.extend({ settlementId: SETTLEMENT_ID_SCHEMA }).array(),
});
const PAYABLE_SETTLEMENT_DETAIL_SCHEMA = zSettlementDetailResponse
  .required({
    creatorName: true,
    bank: true,
    accountNumber: true,
    accountHolder: true,
    photos: true,
  })
  .extend({
    settlementId: SETTLEMENT_ID_SCHEMA,
    myAmount: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
    paymentStatus: z.enum(['PAID', 'UNPAID']),
    isMe: z.literal(false),
  });

/** 본인이 송금할 수 있는 정산으로 검증한 상세 응답입니다. */
export type PayableSettlement = z.infer<typeof PAYABLE_SETTLEMENT_DETAIL_SCHEMA>;

function payableItems({ pages }: InfiniteData<SettlementListResponse>) {
  return pages
    .flatMap((page) => SETTLEMENT_LIST_SCHEMA.parse(page).items)
    .filter((item) => !item.isMe && item.paymentStatus !== null);
}

/** 불러온 페이지의 본인 송금 대상만 상세 조회합니다. 다음 페이지가 있으면 합계는 전체 금액이 아닙니다. */
export function useSettlementSend(afterpartyId: number) {
  const { apiOptions } = useNativeAuthSession();
  const { shouldRethrow } = useErrorBoundaryPolicy();
  const client = useQueryClient();
  const saving = useIsMutating({ mutationKey: paymentMutationKey(apiOptions) }) > 0;
  const options = { ...apiOptions, path: { afterpartyId } };
  const settlementListOptions = listInfiniteOptions(options);
  const settlementListQuery = useSuspenseInfiniteQuery(
    infiniteQueryOptions({
      ...settlementListOptions,
      queryFn:
        typeof settlementListOptions.queryFn === 'function'
          ? settlementListOptions.queryFn
          : undefined,
      initialPageParam: { path: { afterpartyId } },
      getNextPageParam: (page) => page.nextCursor ?? undefined,
      select: payableItems,
    }),
  );
  const payableSettlementItems = settlementListQuery.data;
  const settlementDetailQueries = useSuspenseQueries({
    queries: payableSettlementItems.map(({ settlementId }) => ({
      ...detailOptions({ ...apiOptions, path: { afterpartyId, settlementId } }),
      select: (data: unknown) => PAYABLE_SETTLEMENT_DETAIL_SCHEMA.parse(data),
    })),
  });
  async function refresh() {
    const refreshed = await settlementListQuery.refetch();
    await Promise.all(
      (refreshed.data ?? []).map(({ settlementId }) =>
        client.invalidateQueries({
          queryKey: detailQueryKey({ ...apiOptions, path: { afterpartyId, settlementId } }),
          exact: true,
        }),
      ),
    );
  }
  useThrowQueryError(settlementListQuery);
  const failure = settlementDetailQueries.find((query) =>
    shouldThrowQueryError(query, shouldRethrow),
  );
  useThrowQueryError({ error: failure?.error, isFetching: false, data: failure?.data });
  const payableSettlements = settlementDetailQueries.map(({ data }) => data);
  const unpaid = payableSettlements.filter(({ paymentStatus }) => paymentStatus === 'UNPAID');
  return {
    settlementListQuery,
    refresh,
    saving,
    payableSettlements,
    paymentSummary: {
      pendingCount: unpaid.length,
      pendingAmount: unpaid.reduce((sum, { myAmount }) => sum + myAmount, 0),
      paidCount: payableSettlements.length - unpaid.length,
    },
    hasSettlementDetailError: settlementDetailQueries.some((query) => query.isError),
  };
}

/** 성공 후 생성 Query key를 무효화합니다. 조회 실패는 저장 실패로 바꾸지 않습니다. */
export function useSettlementPayment(afterpartyId: number, settlementId: number) {
  const { apiOptions } = useNativeAuthSession();
  const queryClient = useQueryClient();
  const options = { ...apiOptions, path: { afterpartyId, settlementId } };
  return useMutation({
    ...paymentMutation(apiOptions),
    onSuccess: () => {
      const listOptions = { ...apiOptions, path: { afterpartyId } };
      [
        detailQueryKey(options),
        listQueryKey(listOptions),
        listInfiniteQueryKey(listOptions),
        summaryQueryKey(options),
      ].forEach((queryKey) => {
        void queryClient.invalidateQueries({ queryKey });
      });
    },
  });
}
