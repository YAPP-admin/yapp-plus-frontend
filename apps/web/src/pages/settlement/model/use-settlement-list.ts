/** 현재 뒤풀이 목록을 정산용 캐시로 읽고, 불러온 뒤풀이마다 전체 정산을 한 번에 조회합니다. */
import {
  infiniteQueryOptions,
  queryOptions,
  useSuspenseQueries,
  useQueryClient,
  type QueryFunctionContext,
  useSuspenseInfiniteQuery,
  useSuspenseQuery,
} from '@tanstack/react-query';
import { z } from 'zod';
import { koreanDateString } from '@/shared/lib/korean-date-time';
import {
  find3Options,
  list,
  listQueryKey,
  list7InfiniteOptions,
  summaryOptions,
  zSettlementListResponse,
  zSettlementListItemResponse,
  zSettlementSummaryResponse,
} from '@yapp-plus/api/generated';
import { diningPageResponseSchema } from '@/features/dining';
import { useNativeAuthSession } from '@/features/auth';
import { useRefetchOnScreenReturn } from '@/shared/lib/screen-activity';
import { shouldThrowQueryError, useThrowQueryError } from '@/shared/lib/query-error-policy';
import { useErrorBoundaryPolicy } from '@/shared/ui/error-boundary-policy';
import type { SettlementListEntry } from './settlement-list';

const WEEKDAY = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', weekday: 'short' });
const TIME = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
const ID = z.number().int().positive().max(Number.MAX_SAFE_INTEGER);
const AMOUNT = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const PARTIES = diningPageResponseSchema.extend({
  items: diningPageResponseSchema.shape.items.element.extend({ afterpartyId: ID }).array(),
});
const SETTLEMENTS = zSettlementListResponse.extend({
  items: zSettlementListItemResponse.extend({ settlementId: ID, myAmount: AMOUNT }).array(),
});
const SUMMARY = zSettlementSummaryResponse.extend({
  debtorCount: z.number().int().nonnegative(),
  paidCount: z.number().int().nonnegative(),
});

/** 뒤풀이 목록만 페이지로 나누고, 정산자 요약을 포함한 집계 결과는 원본 목록과 구분해 캐시합니다. */
export function useSettlementList() {
  const { apiOptions } = useNativeAuthSession();
  const { shouldRethrow } = useErrorBoundaryPolicy();
  const client = useQueryClient();
  const profile = useSuspenseQuery({
    ...find3Options(apiOptions),
    select: (data) => ID.parse(data.userId),
  });
  useThrowQueryError(profile);
  const generated = list7InfiniteOptions({
    ...apiOptions,
    query: { filter: 'ALL' },
    responseValidator: (data) => PARTIES.parseAsync(data),
  });
  const scopedKey = { ...generated.queryKey[0], purpose: 'settlement' };
  const queryKey: [typeof scopedKey] = [scopedKey];
  const parties = useSuspenseInfiniteQuery(
    infiniteQueryOptions({
      ...generated,
      queryKey,
      queryFn: typeof generated.queryFn === 'function' ? generated.queryFn : undefined,
      initialPageParam: { query: { filter: 'ALL' } },
      getNextPageParam: (page) => page.nextCursor ?? undefined,
      select: ({ pages }) => pages.flatMap((page) => PARTIES.parse(page).items),
    }),
  );
  useThrowQueryError({ error: parties.error, isFetching: parties.isFetching, data: parties.data });
  const groups = useSuspenseQueries({
    queries: parties.data.map((party) => {
      const options = {
        ...apiOptions,
        path: { afterpartyId: party.afterpartyId },
        query: { all: true },
      };
      // 인증 정보와 요청 훅은 키에 넣지 않으며 계정 전환은 캐시 경계에서 처리합니다.
      // oxlint-disable-next-line query/exhaustive-deps
      return queryOptions({
        queryKey: [...listQueryKey(options), 'entries'],
        queryFn: async ({ signal }: QueryFunctionContext): Promise<SettlementListEntry[]> => {
          const { data } = await list({ ...options, signal, throwOnError: true });
          const { items } = SETTLEMENTS.parse(data);
          const startsAt = new Date(party.startsAt);
          const date = koreanDateString(startsAt.getTime()).replaceAll('-', '.');
          const dateLabel = `${date} (${WEEKDAY.format(startsAt)}) ${TIME.format(startsAt)}`;
          return Promise.all(
            items
              .filter((item) => item.isMe || item.paymentStatus !== null)
              .map(async (item) => {
                const summary = item.isMe
                  ? SUMMARY.parse(
                      await client.fetchQuery(
                        summaryOptions({
                          ...apiOptions,
                          path: {
                            afterpartyId: party.afterpartyId,
                            settlementId: item.settlementId,
                          },
                        }),
                      ),
                    )
                  : null;
                return {
                  settlementId: item.settlementId,
                  diningId: party.afterpartyId,
                  creatorUserId: item.creatorUserId,
                  title: party.title,
                  dateLabel,
                  myPayment: item.isMe
                    ? null
                    : {
                        amount: item.myAmount,
                        completed: item.paymentStatus === 'PAID',
                      },
                  recipientCount: summary?.debtorCount ?? 0,
                  paidCount: summary?.paidCount ?? 0,
                };
              }),
          );
        },
      });
    }),
  });
  useRefetchOnScreenReturn({
    isStale: parties.isStale || groups.some((query) => query.isStale),
    refetch: async (options) => {
      await Promise.all(groups.map((query) => query.refetch(options)));
      return parties.refetch(options);
    },
  });
  const failed = groups.find((query) => shouldThrowQueryError(query, shouldRethrow));
  useThrowQueryError({ error: failed?.error, isFetching: false, data: failed?.data });
  return {
    parties,
    groups,
    userId: profile.data,
    entries: groups.flatMap(({ data }) => data),
  };
}
