/** 소모임 상세 URL을 개발 환경에서만 페이지에 연결합니다. */
import { createFileRoute, notFound } from '@tanstack/react-router';
import { isGatheringEnabled } from '~/features/gathering';
import { GatheringDetailPage, gatheringDetailSearchSchema } from '~/pages/gathering-detail';

export const Route = createFileRoute('/_dashboard/gatherings/$gatheringId')({
  staticData: { navigation: { menu: 'gatherings', pageLabel: '소모임 상세' } },
  validateSearch: gatheringDetailSearchSchema,
  beforeLoad: () => {
    if (!isGatheringEnabled()) {
      // TanStack Router는 notFound 객체를 throw해 404 화면으로 전환합니다.
      // oxlint-disable-next-line typescript/only-throw-error
      throw notFound();
    }
  },
  head: () => ({ meta: [{ title: '소모임 상세 | YAPP+ Admin' }] }),
  component: GatheringDetailRoute,
});

function GatheringDetailRoute() {
  const { gatheringId } = Route.useParams();

  const { week, ...listSearch } = Route.useSearch();
  const navigate = Route.useNavigate();

  return (
    <GatheringDetailPage
      gatheringId={gatheringId}
      week={week}
      listSearch={listSearch}
      onWeekChange={(nextWeek) => {
        // 열 때만 기록을 남겨 뒤로가기로 패널을 닫고, 닫은 뒤에는 다시 열리지 않게 합니다.
        void navigate({
          search: { ...listSearch, week: nextWeek },
          replace: nextWeek === undefined,
          resetScroll: false,
        });
      }}
    />
  );
}
