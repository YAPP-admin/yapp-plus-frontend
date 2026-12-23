/** 생성 현황 조회가 서버 오류와 기존 캐시를 그대로 전달하는지 검증합니다. */
import { createElement, Suspense } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ApiError } from '@yapp-plus/api';
import { find7QueryKey } from '@yapp-plus/api/generated';
import { ErrorBoundary } from 'react-error-boundary';
import { http, HttpResponse } from 'msw';
import { expect, it, vi } from 'vitest';
import { apiBaseUrl, server } from '@/mocks/server';
import { useCurrentWeekTeamPhotoProgress } from './team-attendance-gallery';

vi.mock('@/features/auth', () => ({
  useNativeAuthSession: () => ({
    phase: 'SIGNED_IN',
    apiOptions: { baseUrl: 'https://api.yapp.test' },
  }),
}));

const ENDPOINT = `${apiBaseUrl}/api/sessions/current-week/team-attendance-photos`;

function Progress() {
  const { data, error } = useCurrentWeekTeamPhotoProgress();

  return createElement(
    'output',
    null,
    error instanceof ApiError ? String(error.status) : String(data.sessionId),
  );
}

function renderProgress() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    createElement(
      QueryClientProvider,
      { client },
      createElement(
        ErrorBoundary,
        {
          fallbackRender: ({ error }) =>
            createElement(
              'div',
              { role: 'alert' },
              error instanceof ApiError ? String(error.status) : '오류',
            ),
        },
        createElement(Suspense, { fallback: null }, createElement(Progress)),
      ),
    ),
  );

  return client;
}

it('정상 부재 응답도 생성 쿼리 오류 상태로 전달한다', async () => {
  server.use(
    http.get(ENDPOINT, () =>
      HttpResponse.json({
        sessionId: 12,
        sessionName: '팀 세션',
        approvedTeamCount: 0,
        totalTeamCount: 0,
        teams: [],
      }),
    ),
  );
  const cache = renderProgress();
  expect(await screen.findByText('12')).toBeInTheDocument();
  server.use(
    http.get(ENDPOINT, () => HttpResponse.json({ code: 'TEAM_PHOTO_NOT_FOUND' }, { status: 404 })),
  );
  await cache.invalidateQueries({ queryKey: find7QueryKey({ baseUrl: apiBaseUrl }) });
  expect(await screen.findByText('404')).toBeInTheDocument();
  expect(cache.getQueryState(find7QueryKey({ baseUrl: apiBaseUrl }))?.status).toBe('error');
});

it.each([401, 403, 404, 503])('계약에 없는 부재나 인증 오류는 실패 상태다 (%s)', async (status) => {
  server.use(http.get(ENDPOINT, () => HttpResponse.json({ code: 'OTHER' }, { status })));
  const cache = renderProgress();
  expect(await screen.findByRole('alert')).toHaveTextContent(String(status));
  await waitFor(() =>
    expect(cache.getQueryState(find7QueryKey({ baseUrl: apiBaseUrl }))?.status).toBe('error'),
  );
});
