/** 어드민 전체의 재시도·자동 재조회 기본 정책을 구성합니다. */
import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { reportAdminError } from './monitoring/report-error';

export function createAdminQueryClient() {
  return new QueryClient({
    queryCache: new QueryCache({ onError: reportAdminError }),
    mutationCache: new MutationCache({ onError: reportAdminError }),
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        retry: false,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
      },
    },
  });
}
