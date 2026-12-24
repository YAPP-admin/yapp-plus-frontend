/** 소모임 목록 URL의 탭과 검색어를 개발 환경에서만 페이지에 연결합니다. */
import { useCallback } from 'react';
import { createFileRoute, notFound, stripSearchParams } from '@tanstack/react-router';
import { isGatheringEnabled } from '~/features/gathering';
import {
  GatheringsPage,
  gatheringListSearchDefaults,
  gatheringListSearchSchema,
} from '~/pages/gatherings';

export const Route = createFileRoute('/_dashboard/gatherings/')({
  staticData: { navigation: { menu: 'gatherings', pageLabel: '소모임' } },
  validateSearch: gatheringListSearchSchema,
  search: { middlewares: [stripSearchParams(gatheringListSearchDefaults)] },
  beforeLoad: () => {
    if (!isGatheringEnabled()) {
      // TanStack Router는 notFound 객체를 throw해 404 화면으로 전환합니다.
      // oxlint-disable-next-line typescript/only-throw-error
      throw notFound();
    }
  },
  head: () => ({ meta: [{ title: '소모임 | YAPP+ Admin' }] }),
  component: GatheringsRoute,
});

function GatheringsRoute() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const handleSearch = useCallback(
    (q: string) => {
      void navigate({
        search: (previous) => ({ ...previous, q }),
        replace: true,
        resetScroll: false,
      });
    },
    [navigate],
  );

  return (
    <GatheringsPage
      search={search}
      onTabChange={(tab) => {
        void navigate({ search: (previous) => ({ ...previous, tab }), resetScroll: false });
      }}
      onSearch={handleSearch}
    />
  );
}
