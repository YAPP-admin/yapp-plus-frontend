/** 뒤풀이와 정산 목록을 구독하고, 본인이 정산한 항목의 요약을 조회합니다. */
import {
  infiniteQueryOptions,
  useSuspenseQueries,
  useQueryClient,
  useQueries,
  useSuspenseInfiniteQuery,
  useSuspenseQuery,
} from '@tanstack/react-query';
import { z } from 'zod';
import { koreanDateString } from '@/shared/lib/korean-date-time';
import {
  find3Options,
  listOptions,
  list7InfiniteOptions,
  summaryOptions,
  zSettlementListResponse,
  zSettlementListItemResponse,
  zSettlementSummaryResponse,
} from '@yapp-plus/api/generated';
import { diningPageResponseSchema } from '@/features/dining';
import { useNativeAuthSession } from '@/features/auth';
import { shouldThrowQueryError, useThrowQueryError } from '@/shared/lib/query-error-policy';
import { useErrorBoundaryPolicy } from '@/shared/ui/error-boundary-policy';
import type { SettlementListEntry, SettlementListSelection } from './settlement-list';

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

/** 불러온 뒤풀이의 전체 정산과 정산자 요약을 화면에 연결합니다. */
export function useSettlementList(tab: SettlementListSelection['tab']) {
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
  const partiesKey: [typeof scopedKey] = [scopedKey];
  const parties = useSuspenseInfiniteQuery(
    infiniteQueryOptions({
      ...generated,
      queryKey: partiesKey,
      queryFn: typeof generated.queryFn === 'function' ? generated.queryFn : undefined,
      initialPageParam: { query: { filter: 'ALL' } },
      getNextPageParam: (page) => page.nextCursor ?? undefined,
      select: ({ pages }) => pages.flatMap((page) => PARTIES.parse(page).items),
    }),
  );
  useThrowQueryError({ error: parties.error, isFetching: parties.isFetching, data: parties.data });
  const groupOptions = parties.data.map(({ afterpartyId }) => ({
    ...listOptions({ ...apiOptions, path: { afterpartyId }, query: { all: true } }),
    select: (data: unknown) => SETTLEMENTS.parse(data).items,
  }));
  const groups = useSuspenseQueries({ queries: groupOptions });
  const rows = parties.data.flatMap((party, index) => {
    const startsAt = new Date(party.startsAt);
    const date = koreanDateString(startsAt.getTime()).replaceAll('-', '.');
    const dateLabel = `${date} (${WEEKDAY.format(startsAt)}) ${TIME.format(startsAt)}`;
    return (groups[index]?.data ?? [])
      .filter((item) => item.isMe || item.paymentStatus !== null)
      .map((item) => ({ party, item, dateLabel }));
  });
  const ownedRows = tab === 'receive' ? rows.filter(({ item }) => item.isMe) : [];
  const ownedOptions = ownedRows.map(({ party, item }) => ({
    ...summaryOptions({
      ...apiOptions,
      path: { afterpartyId: party.afterpartyId, settlementId: item.settlementId },
    }),
    refetchOnMount: false,
    select: (data: unknown) => SUMMARY.parse(data),
  }));
  const summaries = useQueries({ queries: ownedOptions });
  const groupFailure = groups.find((query) => shouldThrowQueryError(query, shouldRethrow));
  useThrowQueryError({ error: groupFailure?.error, isFetching: false, data: groupFailure?.data });
  const summaryFailure = summaries.find((query) => shouldThrowQueryError(query, shouldRethrow));
  useThrowQueryError({
    error: summaryFailure && shouldRethrow(summaryFailure.error) ? summaryFailure.error : null,
    isFetching: false,
    data: undefined,
  });
  const summaryByRow = new Map(ownedRows.map((row, index) => [row, summaries[index]?.data]));

  async function refresh() {
    await Promise.all(
      [
        partiesKey,
        ...groupOptions.map((option) => option.queryKey),
        ...ownedOptions.map((option) => option.queryKey),
      ].map((queryKey) => client.invalidateQueries({ queryKey, exact: true })),
    );
  }

  const entries: SettlementListEntry[] = rows.map((row) => {
    const { party, item, dateLabel } = row;
    const summary = summaryByRow.get(row);
    return {
      settlementId: item.settlementId,
      diningId: party.afterpartyId,
      creatorUserId: item.creatorUserId,
      title: party.title,
      dateLabel,
      myPayment: item.isMe
        ? null
        : { amount: item.myAmount, completed: item.paymentStatus === 'PAID' },
      recipientCount: summary?.debtorCount ?? 0,
      paidCount: summary?.paidCount ?? 0,
    };
  });
  return {
    parties,
    groups,
    refresh,
    userId: profile.data,
    entries,
    summaryLoading: summaries.some((query) => query.isPending),
    summaryFailed: summaryFailure !== undefined,
    retrySummaries: () =>
      Promise.all(summaries.filter((query) => query.isError).map((query) => query.refetch())),
  };
}
