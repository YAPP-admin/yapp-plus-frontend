import { ApiError } from '@yapp-plus/api';
import {
  create7Mutation,
  detail3Options,
  detail3QueryKey,
  groupsOptions,
  list2InfiniteOptions,
  list2InfiniteQueryKey,
  previewOptions,
  recipients2InfiniteOptions,
  update4Mutation,
  type AfterpartyGroupResponse,
  type AfterpartyRecipientResponse,
  type AdminAfterpartyResponse,
} from '@yapp-plus/api/generated';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { type DiningPeriod, type DiningResponseFilter } from './dining-search';

export const diningRoles = ['STAFF', 'PLAYER'] as const;
export type DiningRole = (typeof diningRoles)[number];

const normalizedDiningRoles: readonly DiningRole[] = ['PLAYER', 'STAFF'];
const staleTime = 60_000;

function getNextPageParam(lastPage: { nextCursor: string | null }) {
  return lastPage.nextCursor ?? undefined;
}

export function normalizeDiningRoles(roles: readonly DiningRole[]) {
  return normalizedDiningRoles.filter((role) => roles.includes(role));
}

export function diningListQueryOptions(generationId: number, period: DiningPeriod) {
  const options = { path: { generationId }, query: { period } } as const;

  return {
    ...list2InfiniteOptions(options),
    retry: false,
    staleTime,
    initialPageParam: options,
    getNextPageParam,
  };
}

export function diningDetailQueryOptions(afterpartyId: number) {
  return {
    ...detail3Options({ path: { afterpartyId } }),
    retry: false,
    staleTime,
  };
}

export function diningGroupsQueryOptions(afterpartyId: number) {
  return {
    ...groupsOptions({ path: { afterpartyId } }),
    retry: false,
    staleTime,
  };
}

export function diningRecipientsQueryOptions(afterpartyId: number, response: DiningResponseFilter) {
  const options = { path: { afterpartyId }, query: { response } } as const;

  return {
    ...recipients2InfiniteOptions(options),
    retry: false,
    staleTime,
    initialPageParam: options,
    getNextPageParam,
  };
}

export function diningPreviewQueryOptions(generationId: number, roles: readonly DiningRole[]) {
  const normalizedRoles = normalizeDiningRoles(roles);

  return {
    ...previewOptions({ path: { generationId }, query: { roles: normalizedRoles } }),
    enabled: normalizedRoles.length > 0,
    retry: false,
    staleTime,
  };
}

/** 뒤풀이 목록의 원본 조회 상태와 평탄화한 항목을 반환한다. */
export function useDiningListQuery(generationId: number, period: DiningPeriod) {
  const query = useInfiniteQuery(diningListQueryOptions(generationId, period));

  return {
    query,
    items: query.data?.pages.flatMap((page) => page.items ?? []) ?? [],
  };
}

/** 뒤풀이 상세·팀·수신자 조회 상태와 평탄화한 수신자 항목을 반환한다. */
export function useDiningDetailQueries(afterpartyId: number, response: DiningResponseFilter) {
  const detail = useQuery(diningDetailQueryOptions(afterpartyId));
  const groups = useQuery(diningGroupsQueryOptions(afterpartyId));
  const recipientsQuery = useInfiniteQuery(diningRecipientsQueryOptions(afterpartyId, response));

  return {
    detail,
    groups,
    recipients: {
      query: recipientsQuery,
      items: recipientsQuery.data?.pages.flatMap((page) => page.items ?? []) ?? [],
    },
  };
}

export function useDiningCreateMutation() {
  const queryClient = useQueryClient();
  const mutation = useMutation({ ...create7Mutation(), retry: false });

  return {
    ...mutation,
    invalidateList: (generationId: number) =>
      queryClient.invalidateQueries({
        queryKey: list2InfiniteQueryKey({
          path: { generationId },
          query: { period: 'UPCOMING' },
        }),
      }),
  };
}

/**
 * 제목·소개 글·일정 수정 요청입니다. 성공 후 상세와 같은 기수의 목록(기간 무관)을 다시 조회하며,
 * 재조회 실패는 수정 성공과 분리해 각 화면의 조회 오류로 처리합니다.
 */
export function useDiningUpdateMutation() {
  const queryClient = useQueryClient();
  const mutation = useMutation({ ...update4Mutation(), retry: false });

  return {
    ...mutation,
    invalidateAfterparty: (afterpartyId: number, generationId: number) =>
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: detail3QueryKey({ path: { afterpartyId } }),
        }),
        queryClient.invalidateQueries({
          queryKey: list2InfiniteQueryKey({ path: { generationId } }),
        }),
      ]),
  };
}

export function getAfterpartyApiErrorMessage(
  error: unknown,
  operation: 'list' | 'detail' | 'groups' | 'recipients' | 'preview' | 'create' | 'update',
) {
  const failure = getApiFailure(error);

  if (failure.status === 401) {
    return '로그인이 만료되었어요. 다시 로그인해 주세요.';
  }

  if (failure.message) {
    return failure.message;
  }

  if (failure.status === 404 && operation === 'detail') {
    return '해당 뒤풀이를 찾을 수 없어요. 목록을 확인해 주세요.';
  }

  if (operation === 'create') {
    return '뒤풀이 생성에 실패했어요.';
  }

  if (operation === 'update') {
    return failure.status === 409
      ? '이미 시작한 뒤풀이는 수정할 수 없어요.'
      : '뒤풀이 수정에 실패했어요.';
  }

  if (operation === 'preview') {
    return '초대 대상 수를 불러오지 못했어요.';
  }

  if (operation === 'groups') {
    return '팀별 응답을 불러오지 못했어요.';
  }

  if (operation === 'recipients') {
    return '전체 명단을 불러오지 못했어요.';
  }

  if (operation === 'detail') {
    return '뒤풀이 정보를 불러오지 못했어요.';
  }

  return '뒤풀이 목록을 불러오지 못했어요.';
}

function getApiFailure(error: unknown): { message?: string; status?: number } {
  if (!(error instanceof ApiError)) {
    return {};
  }

  const parsed = z.object({ message: z.string().nullable() }).safeParse(error.body);

  return {
    message: parsed.success && parsed.data.message ? parsed.data.message : undefined,
    status: error.status,
  };
}

export function asDisplayValue(value: string | null | undefined) {
  return value?.trim() ? value : '-';
}

export function asCount(value: number | null | undefined) {
  return value ?? '-';
}

export function responseRate(
  respondedCount: number | null | undefined,
  totalCount: number | null | undefined,
) {
  if (respondedCount == null || totalCount == null) {
    return '-';
  }

  if (totalCount === 0) {
    return '0%';
  }

  return `${Math.round((respondedCount / totalCount) * 100)}%`;
}

export function afterpartyStatusLabel(state: AdminAfterpartyResponse['state']) {
  if (state === 'OPEN') {
    return '진행 중';
  }

  if (state === 'CLOSED' || state === 'ENDED') {
    return '마감';
  }

  return '기타';
}

export function afterpartyStatusTone(state: AdminAfterpartyResponse['state']) {
  return state === 'OPEN' ? 'positive' : 'neutral';
}

export function positionLabel(position: AfterpartyRecipientResponse['position']) {
  if (position == null) {
    return '직군 미지정';
  }

  return (
    {
      PM: 'PM',
      DESIGN: 'Design',
      ANDROID: 'Android',
      IOS: 'iOS',
      WEB: 'Web',
      MOBILE: 'Mobile',
      SERVER: 'Server',
      AI_NATIVE: 'AI Native',
    }[position] ?? '기타'
  );
}

export function groupLabel(group: AfterpartyGroupResponse) {
  if (group.kind === 'STAFF') {
    return '운영진';
  }

  if (group.kind === 'UNASSIGNED') {
    return '기타';
  }

  return asDisplayValue(group.name);
}
