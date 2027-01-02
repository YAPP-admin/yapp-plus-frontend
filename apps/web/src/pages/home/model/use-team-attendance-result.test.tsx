/** 실제 생성 SDK로 현재 세션 조회와 과거 API 미호출·실패 경계를 검증합니다. */
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import {
  fakeAttendanceHistoryItemResponse,
  fakeCurrentGenerationSessionItemResponse,
  fakeCurrentWeekSessionDetailResponse,
  fakeUserTeamPhotoDetailResponse,
} from '@yapp-plus/api/generated/faker';
import { find1Options, type CurrentWeekSessionDetailResponse } from '@yapp-plus/api/generated';
import { http, HttpResponse } from 'msw';
import { Suspense } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { currentWeekQueryOptions } from '@/features/team-attendance';
import { expect, it } from 'vitest';
import { apiBaseUrl, server } from '@/mocks/server';
import { needsResultPhoto, useTeamAttendanceResult } from './use-team-attendance-result';

const SESSION = {
  ...fakeCurrentGenerationSessionItemResponse(),
  type: 'TEAM' as const,
  date: '2026-11-26',
  endDate: '2026-11-26',
  startTime: '14:00',
  endTime: '18:00',
};
const PHOTO = {
  ...fakeUserTeamPhotoDetailResponse(),
  photoId: 203,
  status: 'REJECTED' as const,
  uploadedTime: '14:00',
  selectedMemberCount: 1,
  selectedMe: true,
};
const API = { baseUrl: apiBaseUrl, retry: 0 };
const NOW = Date.parse('2026-11-26T06:00:00Z');

function setup({
  failure = false,
  future = false,
  priority = false,
  empty = false,
  invalidPhoto = false,
  regular = false,
  available = false,
} = {}) {
  const calls: number[] = [];
  const cursors: (string | null)[] = [];
  let scheduleRequests = 0;
  const ids = empty ? Array.from({ length: 40 }, (_, index) => index + 1) : [3, 2, 1];
  const sessions = ids.map((sessionId) => ({
    ...SESSION,
    sessionId,
    startTime: future ? '16:00' : '14:00',
  }));
  const items = (empty ? [] : sessions).map(({ sessionId }) => ({
    ...fakeAttendanceHistoryItemResponse(),
    sessionId,
    attendanceStatus: 'UNDECIDED' as const,
    staffDecisionStatus: 'REJECTED' as const,
  }));
  server.use(
    http.get(`${apiBaseUrl}/api/generations/current/sessions`, () => {
      scheduleRequests++;

      return HttpResponse.json({ generationId: 28, generationNumber: 28, sessions });
    }),
    http.get(`${apiBaseUrl}/api/sessions/current-week`, () =>
      HttpResponse.json({
        weekStartDate: '2026-11-22',
        weekEndDate: '2026-11-28',
        session: empty
          ? null
          : {
              ...fakeCurrentWeekSessionDetailResponse(),
              ...sessions[priority ? 1 : 0],
              type: regular ? 'REGULAR' : 'TEAM',
              attendanceStatus: available ? 'AVAILABLE' : 'REJECTED',
              canSubmitTeamPhoto: true,
            },
      }),
    ),
    http.get(`${apiBaseUrl}/api/attendance-history`, ({ request }) => {
      const cursor = new URL(request.url).searchParams.get('cursor');
      cursors.push(cursor);

      return HttpResponse.json({
        summary: { totalSessionCount: 3, startedSessionCount: 3 },
        items: cursor ? items.slice(1) : items.slice(0, 1),
        nextCursor: cursor || empty ? null : 'next',
      });
    }),
    http.get(`${apiBaseUrl}/api/sessions/:sessionId/team-attendance-photos`, ({ params }) => {
      calls.push(Number(params.sessionId));

      return failure
        ? HttpResponse.json({ code: 'FORBIDDEN', message: '접근 불가' }, { status: 403 })
        : HttpResponse.json({ photo: { ...PHOTO, photoId: invalidPhoto ? -1 : PHOTO.photoId } });
    }),
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(
    find1Options({ ...API, path: { sessionId: 3 } }).queryKey,
    { photo: PHOTO },
    { updatedAt: Date.now() - 31_000 },
  );
  function PhotoResult({ session }: { session: CurrentWeekSessionDetailResponse }) {
    const result = useTeamAttendanceResult(API, session, NOW);

    return result ? <output data-testid="result">{JSON.stringify(result)}</output> : null;
  }
  function Result() {
    const week = useQuery(currentWeekQueryOptions(API));
    const session = week.data?.session;

    if (!week.isSuccess) {
      return null;
    }

    return session && needsResultPhoto(session, NOW) ? (
      <PhotoResult session={session} />
    ) : (
      <output data-testid="no-result" />
    );
  }
  render(
    <QueryClientProvider client={client}>
      <ErrorBoundary fallback={<output data-testid="error" />}>
        <Suspense fallback={null}>
          <Result />
        </Suspense>
      </ErrorBoundary>
    </QueryClientProvider>,
  );

  return {
    calls,
    cursors,
    client,
    get scheduleRequests() {
      return scheduleRequests;
    },
  };
}

it('현재 세션 사진만 조회하고 과거 출석 내역을 조회하지 않는다', async () => {
  const hook = setup();
  await waitFor(() => {
    expect(screen.getByTestId('result')).toHaveTextContent('"sessionId":3');
  });
  expect(hook.calls).toEqual([3]);
  expect(hook.cursors).toEqual([]);
  expect(hook.scheduleRequests).toBe(0);
});

it('목록의 최신 세션과 무관하게 current-week 세션만 안내한다', async () => {
  const hook = setup({ priority: true });
  const rendered = await screen.findByTestId('result');
  expect(rendered).toHaveTextContent('"sessionId":2');
  expect(rendered).toHaveTextContent('"canSubmitTeamPhoto":true');
  expect(hook.calls).toEqual([2]);
});

it.each([{ failure: true }, { invalidPhoto: true }])(
  '사진 조회·검증 실패는 캐시나 photo:null로 대체하지 않는다: %j',
  async (options) => {
    const hook = setup(options);
    await waitFor(() => expect(hook.client.isFetching()).toBe(0));
    expect(screen.queryByTestId('result')).not.toBeInTheDocument();
    expect(hook.calls).toEqual([3]);
  },
);

it('본인 내역이 없는 긴 세션 목록은 추가 렌더와 사진 조회 없이 종료한다', async () => {
  const hook = setup({ empty: true });
  await screen.findByTestId('no-result');
  expect(hook.calls).toEqual([]);
});

it.each([{ future: true }, { regular: true }, { available: true }])(
  '결과 대상이 아니면 사진 조회와 안내를 하지 않는다: %j',
  async (options) => {
    const hook = setup(options);
    await screen.findByTestId('no-result');
    expect(hook.calls).toEqual([]);
  },
);
