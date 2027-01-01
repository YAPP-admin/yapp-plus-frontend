/** 정산자용 수금 요약과 상태별 납부 명단을 생성 API로 조회하고 경계에서 검증합니다. */
import { infiniteQueryOptions, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { z } from 'zod';
import {
  summaryOptions,
  detail1Options,
  detail6Options,
  zSettlementDetailResponse,
  zAppAfterpartyDetailResponse,
  recipientsInfiniteOptions,
  zSettlementSummaryResponse,
  zSettlementPeopleResponse,
  zSettlementPersonResponse,
} from '@yapp-plus/api/generated';
import { useNativeAuthSession } from '@/features/auth';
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

/** 재조회 실패에는 마지막 성공 데이터를 유지하고 인증 오류는 복구 경로로 전달합니다. */
export function useSettlementStatus(afterpartyId: number, settlementId: number) {
  const { apiOptions } = useNativeAuthSession();
  const client = useQueryClient();
  const summaryQuery = useSuspenseQuery({
    ...summaryOptions({ ...apiOptions, path: { afterpartyId, settlementId } }),
    select: (data: unknown) => SUMMARY_SCHEMA.parse(data),
  });
  const diningQuery = useSuspenseQuery({
    ...detail6Options({ ...apiOptions, path: { afterpartyId } }),
    select: (data: unknown) => DINING_SCHEMA.parse(data),
  });
  const detailQuery = useSuspenseQuery({
    ...detail1Options({ ...apiOptions, path: { afterpartyId, settlementId } }),
    select: (data: unknown) => DETAIL_SCHEMA.parse(data),
  });
  useThrowQueryError([summaryQuery, diningQuery, detailQuery]);
  async function refresh(paymentStatus: 'PAID' | 'UNPAID') {
    const options = { ...apiOptions, path: { afterpartyId, settlementId } };
    const keys = [
      summaryOptions(options).queryKey,
      detail6Options({ ...apiOptions, path: { afterpartyId } }).queryKey,
      detail1Options(options).queryKey,
      recipientsInfiniteOptions({ ...options, query: { paymentStatus } }).queryKey,
    ];
    await Promise.all(keys.map((queryKey) => client.invalidateQueries({ queryKey, exact: true })));
  }

  return { summaryQuery, diningQuery, detailQuery, refresh };
}

/** 수금 현황과 편집에서 동일한 명단 캐시와 커서를 사용합니다. */
export function useSettlementRecipientOptions(
  afterpartyId: number,
  settlementId: number,
  paymentStatus: 'PAID' | 'UNPAID',
) {
  const { apiOptions } = useNativeAuthSession();
  const path = { afterpartyId, settlementId };
  const options = recipientsInfiniteOptions({ ...apiOptions, path, query: { paymentStatus } });

  return infiniteQueryOptions({
    ...options,
    queryFn: typeof options.queryFn === 'function' ? options.queryFn : undefined,
    initialPageParam: { path, query: { paymentStatus } },
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    select: (data) => data.pages.flatMap((page) => PEOPLE_SCHEMA.parse(page).items),
  });
}
