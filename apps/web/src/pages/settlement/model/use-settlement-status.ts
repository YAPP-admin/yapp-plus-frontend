/** 정산자용 수금 요약과 상태별 납부 명단을 생성 API로 조회하고 경계에서 검증합니다. */
import { useInfiniteQuery, useSuspenseQuery } from '@tanstack/react-query';
import { z } from 'zod';
import {
  summaryOptions,
  detail4Options,
  zAppAfterpartyDetailResponse,
  recipientsInfiniteOptions,
  zSettlementSummaryResponse,
  zSettlementPeopleResponse,
  zSettlementPersonResponse,
} from '@yapp-plus/api/generated';
import { useNativeAuthSession } from '@/features/auth';
import { useRefetchOnScreenReturn } from '@/shared/lib/screen-activity';

const DINING_SCHEMA = zAppAfterpartyDetailResponse.required({
  title: true,
  content: true,
  startsAt: true,
});
const AMOUNT_SCHEMA = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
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

/** 집계는 서버 요약 기준이며 로드한 명단 페이지 수와 무관합니다. */
export function useSettlementStatus(afterpartyId: number, settlementId: number) {
  const { apiOptions } = useNativeAuthSession();
  const summaryQuery = useSuspenseQuery({
    ...summaryOptions({ ...apiOptions, path: { afterpartyId, settlementId } }),
    select: (data: unknown) => SUMMARY_SCHEMA.parse(data),
  });
  const diningQuery = useSuspenseQuery({
    ...detail4Options({ ...apiOptions, path: { afterpartyId } }),
    select: (data: unknown) => DINING_SCHEMA.parse(data),
  });
  useRefetchOnScreenReturn(summaryQuery);
  useRefetchOnScreenReturn(diningQuery);
  return { summaryQuery, diningQuery };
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
  useRefetchOnScreenReturn(recipientsQuery);
  return recipientsQuery;
}
