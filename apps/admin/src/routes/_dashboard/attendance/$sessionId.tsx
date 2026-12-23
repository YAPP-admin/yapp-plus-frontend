import { createFileRoute, stripSearchParams } from '@tanstack/react-router';
import {
  SessionAttendancePage,
  sessionAttendanceSearchDefaults,
  sessionAttendanceSearchSchema,
} from '~/pages/attendance';

export const Route = createFileRoute('/_dashboard/attendance/$sessionId')({
  staticData: { navigation: { menu: 'attendance', pageLabel: '세션별 출석부' } },
  validateSearch: sessionAttendanceSearchSchema,
  search: { middlewares: [stripSearchParams(sessionAttendanceSearchDefaults)] },
  head: () => ({ meta: [{ title: '세션별 출석부 | YAPP+ Admin' }] }),
  component: SessionAttendanceRoute,
});
function SessionAttendanceRoute() {
  const { sessionId } = Route.useParams();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();

  return (
    <SessionAttendancePage
      sessionId={sessionId}
      search={search}
      onSearchChange={(change, options) => {
        // 이름 입력은 글자마다 기록을 남기지 않도록 현재 항목을 교체한다.
        void navigate({
          search: (previous) => ({ ...previous, ...change }),
          replace: options?.replace,
          resetScroll: false,
        });
      }}
    />
  );
}
