/** 현재 뒤풀이 목록을 정산용 캐시로 읽고, 로드한 뒤풀이의 정산만 끝까지 조회합니다. */
import {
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
  list5InfiniteOptions,
  summaryOptions,
  zAppAfterpartyPageResponse,
  zAppAfterpartyListItemResponse,
  zSettlementListResponse,
  zSettlementListItemResponse,
  zSettlementSummaryResponse,
} from '@yapp-plus/api/generated';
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
const PARTIES = zAppAfterpartyPageResponse.extend({
  items: zAppAfterpartyListItemResponse
    .required({ title: true, startsAt: true })
    .extend({ afterpartyId: ID })
    .array(),
});
const SETTLEMENTS = zSettlementListResponse.extend({
  items: zSettlementListItemResponse
    .required({ creatorUserId: true })
    .extend({ settlementId: ID, myAmount: AMOUNT.optional() })
    .array(),
});
const SUMMARY = zSettlementSummaryResponse.extend({
  debtorCount: z.number().int().nonnegative(),
  paidCount: z.number().int().nonnegative(),
});

/** 다음 커서가 있을 때만 추가 조회하며 중간 결과를 합계로 반환하지 않습니다. */
export function useSettlementList() {
  const { apiOptions } = useNativeAuthSession();
  const { shouldRethrow } = useErrorBoundaryPolicy();
  const client = useQueryClient();
  const profile = useSuspenseQuery({
    ...find3Options(apiOptions),
    select: (data) => ID.parse(data.userId),
  });
  useThrowQueryError(profile);
  const generated = list5InfiniteOptions({ ...apiOptions, query: { filter: 'ALL' } });
  const scopedKey = { ...generated.queryKey[0], purpose: 'settlement' };
  const queryKey: [typeof scopedKey] = [scopedKey];
  const parties = useSuspenseInfiniteQuery({
    ...generated,
    queryKey,
    queryFn: typeof generated.queryFn === 'function' ? generated.queryFn : undefined,
    initialPageParam: { query: { filter: 'ALL' } },
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    select: ({ pages }) => pages.flatMap((page) => PARTIES.parse(page).items),
  });
  useThrowQueryError({ error: parties.error, isFetching: parties.isFetching, data: parties.data });
  const groups = useSuspenseQueries({
    queries: parties.data.map((party) => ({
      queryKey: [
        ...listQueryKey({ ...apiOptions, path: { afterpartyId: party.afterpartyId } }),
        'all-pages',
      ],
      queryFn: async ({ signal }: QueryFunctionContext): Promise<SettlementListEntry[]> => {
        const items: z.infer<typeof SETTLEMENTS>['items'] = [];
        let cursor: string | undefined;
        do {
          const { data } = await list({
            ...apiOptions,
            path: { afterpartyId: party.afterpartyId },
            query: { cursor },
            signal,
            throwOnError: true,
          });
          const page = SETTLEMENTS.parse(data);
          items.push(...page.items);
          cursor = page.nextCursor ?? undefined;
        } while (cursor);
        return Promise.all(
          items
            .filter((item) => item.isMe || item.paymentStatus !== null)
            .map(async (item) => {
              const summary = item.isMe
                ? SUMMARY.parse(
                    await client.fetchQuery(
                      summaryOptions({
                        ...apiOptions,
                        path: { afterpartyId: party.afterpartyId, settlementId: item.settlementId },
                      }),
                    ),
                  )
                : null;
              return {
                settlementId: item.settlementId,
                diningId: party.afterpartyId,
                creatorUserId: item.creatorUserId,
                title: party.title,
                dateLabel: `${koreanDateString(Date.parse(party.startsAt)).replaceAll('-', '.')} (${WEEKDAY.format(new Date(party.startsAt))}) ${TIME.format(new Date(party.startsAt))}`,
                myPayment: item.isMe
                  ? null
                  : {
                      amount: AMOUNT.parse(item.myAmount),
                      completed: item.paymentStatus === 'PAID',
                    },
                recipientCount: summary?.debtorCount ?? 0,
                paidCount: summary?.paidCount ?? 0,
              };
            }),
        );
      },
    })),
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
