/** 정산자용 수금 요약과 상태별 납부 명단을 생성 API로 조회하고 경계에서 검증합니다. */
import { useQueryClient, useInfiniteQuery, useSuspenseQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { ApiError } from '@yapp-plus/api';
import {
  summaryOptions,
  detailOptions,
  detail5Options,
  zSettlementDetailResponse,
  zAppAfterpartyDetailResponse,
  recipientsInfiniteOptions,
  zSettlementSummaryResponse,
  zSettlementPeopleResponse,
  zSettlementPersonResponse,
} from '@yapp-plus/api/generated';
import { isAuthenticationError, useNativeAuthSession } from '@/features/auth';
import { useThrowQueryError } from '@/shared/lib/query-error-policy';

const DINING_SCHEMA = zAppAfterpartyDetailResponse.required({
  title: true,
  content: true,
  startsAt: true,
});
const AMOUNT_SCHEMA = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const DETAIL_SCHEMA = zSettlementDetailResponse.required({ photos: true }).extend({
  isMe: z.literal(true),
});
const SUMMARY_SCHEMA = zSettlementSummaryResponse
  .extend({
    expectedReceivableAmount: AMOUNT_SCHEMA,
    perPersonAmount: AMOUNT_SCHEMA,
    debtorCount: z.number().int().nonnegative(),
    paidCount: z.number().int().nonnegative(),
  })
  .refine(
    (summary) =>
      summary.paidCount <= summary.debtorCount &&
      summary.expectedReceivableAmount === summary.perPersonAmount * summary.debtorCount,
  );
const PEOPLE_SCHEMA = zSettlementPeopleResponse.extend({
  items: zSettlementPersonResponse
    .required({ name: true })
    .extend({
      recipientId: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
    })
    .array(),
});

/** 일반 재조회 실패는 마지막 성공 데이터를 유지하고 인증·권한 오류만 경계로 전달합니다. */
export function useSettlementStatus(afterpartyId: number, settlementId: number) {
  const { apiOptions } = useNativeAuthSession();
  const client = useQueryClient();
  const summaryQuery = useSuspenseQuery({
    ...summaryOptions({ ...apiOptions, path: { afterpartyId, settlementId } }),
    select: (data: unknown) => SUMMARY_SCHEMA.parse(data),
  });
  const diningQuery = useSuspenseQuery({
    ...detail5Options({ ...apiOptions, path: { afterpartyId } }),
    select: (data: unknown) => DINING_SCHEMA.parse(data),
  });
  const detailQuery = useSuspenseQuery({
    ...detailOptions({ ...apiOptions, path: { afterpartyId, settlementId } }),
    select: (data: unknown) => DETAIL_SCHEMA.parse(data),
  });
  useThrowQueryError(summaryQuery);
  useThrowQueryError(diningQuery);
  useThrowQueryError(detailQuery);
  async function refresh(paymentStatus: 'PAID' | 'UNPAID') {
    const options = { ...apiOptions, path: { afterpartyId, settlementId } };
    const keys = [
      summaryOptions(options).queryKey,
      detail5Options({ ...apiOptions, path: { afterpartyId } }).queryKey,
      detailOptions(options).queryKey,
      recipientsInfiniteOptions({ ...options, query: { paymentStatus } }).queryKey,
    ];
    await Promise.all(keys.map((queryKey) => client.invalidateQueries({ queryKey, exact: true })));
  }
  return { summaryQuery, diningQuery, detailQuery, refresh };
}

/** 선택한 상태의 명단만 조회합니다. 더 보기 실패에도 이미 읽은 명단을 유지합니다. */
export function useSettlementRecipients(
  afterpartyId: number,
  settlementId: number,
  paymentStatus: 'PAID' | 'UNPAID',
) {
  const { apiOptions } = useNativeAuthSession();
  const path = { afterpartyId, settlementId };
  const options = recipientsInfiniteOptions({ ...apiOptions, path, query: { paymentStatus } });
  const recipientsQuery = useInfiniteQuery({
    ...options,
    initialPageParam: { path, query: { paymentStatus } },
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    select: (data) => data.pages.flatMap((page) => PEOPLE_SCHEMA.parse(page).items),
  });
  const error = recipientsQuery.error;
  useThrowQueryError({
    error:
      isAuthenticationError(error) || (error instanceof ApiError && error.status === 403)
        ? error
        : null,
    isFetching: recipientsQuery.isFetching,
  });
  return recipientsQuery;
}
