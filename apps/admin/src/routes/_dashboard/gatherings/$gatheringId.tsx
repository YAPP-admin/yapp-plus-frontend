/** 소모임 상세 URL을 개발 환경에서만 페이지에 연결합니다. */
import { createFileRoute, notFound } from '@tanstack/react-router';
import { GatheringDetailPage, isGatheringDetailEnabled } from '~/pages/gathering-detail';

export const Route = createFileRoute('/_dashboard/gatherings/$gatheringId')({
  staticData: { navigation: { menu: null, section: '커뮤니티', pageLabel: '소모임 상세' } },
  beforeLoad: () => {
    if (!isGatheringDetailEnabled()) {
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

  return <GatheringDetailPage gatheringId={gatheringId} />;
}
