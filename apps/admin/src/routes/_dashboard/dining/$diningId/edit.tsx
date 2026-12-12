import { createFileRoute } from '@tanstack/react-router';
import { DiningEditPage } from '~/pages/dining';

export const Route = createFileRoute('/_dashboard/dining/$diningId/edit')({
  staticData: { navigation: { menu: 'dining', pageLabel: '뒤풀이 수정' } },
  head: () => ({ meta: [{ title: '뒤풀이 수정 | YAPP+ Admin' }] }),
  component: DiningEditRoute,
});

function DiningEditRoute() {
  const { diningId } = Route.useParams();

  return <DiningEditPage diningId={diningId} />;
}
