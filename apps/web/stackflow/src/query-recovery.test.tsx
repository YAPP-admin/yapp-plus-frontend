/** 실제 탭·상세 탐색에서 조회 복구와 캐시 수명을 검증합니다. */
import { notifyManager, QueryClientProvider } from '@tanstack/react-query';
import { find9Options } from '@yapp-plus/api/generated';
import { SnackbarProvider } from '@yapp-plus/ui';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Suspense } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { holdResponse } from '@/shared/testing/hold-response';
import { pullToRefresh } from '@/shared/testing/pull-to-refresh';
import { createAppQueryClient } from '@/app/providers';
import { memberScoreQueryOptions } from '@/features/member-attendance';
import { scoreFixture } from '@/mocks/member-attendance-handlers';
import { scheduleFixture } from '@/mocks/session-handlers';
import { apiBaseUrl, server } from '@/mocks/server';
import { createStackflowApp } from './stack';

const scheduleUrl = `${apiBaseUrl}/api/generations/current/sessions`;
const scoreUrl = `${apiBaseUrl}/api/attendance-scores/me`;
const popstateListeners: EventListenerOrEventListenerObject[] = [];
const addWindowListener = window.addEventListener.bind(window);

beforeEach(() => {
  vi.stubEnv('VITE_API_MOCKING', 'true');
  vi.spyOn(window, 'addEventListener').mockImplementation((type, listener, options) => {
    if (type === 'popstate' && listener) {
      popstateListeners.push(listener);
    }
    addWindowListener(type, listener, options);
  });
});

afterEach(() => {
  for (const listener of popstateListeners.splice(0)) {
    window.removeEventListener('popstate', listener);
  }
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  window.history.replaceState({}, '', '/');
});

async function renderStack(path: string, client = createAppQueryClient()) {
  window.history.replaceState({}, '', path);
  const { Stack, actions } = createStackflowApp({ reducedMotion: true });
  render(
    <QueryClientProvider client={client}>
      <SnackbarProvider>
        <Suspense fallback={<p>로딩 중…</p>}>
          <Stack initialContext={{ platform: 'web', reducedMotion: true }} />
        </Suspense>
      </SnackbarProvider>
    </QueryClientProvider>,
  );
  await waitFor(
    () => expect(document.title).toBe(`${path === '/schedule' ? '일정' : '마이페이지'} | YAPP+`),
    { timeout: 10000 },
  );

  return { client, actions, user: userEvent.setup() };
}

async function flushQueryNotifications() {
  // 먼저 예약된 조회 알림과 그에 따른 React Effect가 끝난 뒤 중복 요청을 확인합니다.
  await act(
    () =>
      new Promise<void>((resolve) => {
        notifyManager.schedule(resolve);
      }),
  );
}

// 첫 진입의 lazy 화면 로딩과 탐색을 포함하므로 내부 10초 대기보다 긴 한도를 둡니다.
it('일정 오류는 탭 복귀 뒤에도 수동 재시도 전까지 유지한다', async () => {
  let calls = 0;
  server.use(
    http.get(scheduleUrl, () => {
      calls++;

      return calls === 1
        ? HttpResponse.json({}, { status: 500 })
        : HttpResponse.json(scheduleFixture);
    }),
  );
  const { user } = await renderStack('/schedule');
  await screen.findByRole('button', { name: '다시 시도' });
  await user.click(screen.getByRole('tab', { name: /^홈$/ }));
  await screen.findByRole('heading', { name: '홈' });
  await flushQueryNotifications();
  expect(calls).toBe(1);
  await user.click(screen.getByRole('tab', { name: /^일정$/ }));
  await screen.findByRole('button', { name: '다시 시도' });
  await flushQueryNotifications();
  expect(calls).toBe(1);
  await user.click(screen.getByRole('button', { name: '다시 시도' }));
  await screen.findByRole('list', { name: '세션 일정 목록' });
  expect(calls).toBe(2);
}, 15000);

it('첫 진입 전 캐시 오류도 수동 재시도 전까지 유지한다', async () => {
  let calls = 0;
  server.use(
    http.get(scheduleUrl, () => {
      calls++;

      return calls === 1
        ? HttpResponse.json({}, { status: 500 })
        : HttpResponse.json(scheduleFixture);
    }),
  );
  const client = createAppQueryClient();
  await expect(
    client.fetchQuery(find9Options({ retry: 0, kyOptions: { throwHttpErrors: false } })),
  ).rejects.toBeDefined();
  const { user } = await renderStack('/schedule', client);
  await screen.findByRole('button', { name: '다시 시도' });
  await flushQueryNotifications();
  expect(calls).toBe(1);
  await user.click(screen.getByRole('tab', { name: /^홈$/ }));
  await screen.findByRole('heading', { name: '홈' });
  await user.click(screen.getByRole('tab', { name: /^일정$/ }));
  await screen.findByRole('button', { name: '다시 시도' });
  expect(calls).toBe(1);
  await user.click(screen.getByRole('button', { name: '다시 시도' }));
  await screen.findByRole('list', { name: '세션 일정 목록' });
  expect(calls).toBe(2);
});

it('반복 실패해도 화면 복귀는 재시도하지 않고 수동 재시도만 요청한다', async () => {
  let calls = 0;
  server.use(
    http.get(scheduleUrl, () => {
      calls++;

      return calls < 3
        ? HttpResponse.json({}, { status: 500 })
        : HttpResponse.json(scheduleFixture);
    }),
  );
  const { user } = await renderStack('/schedule');
  await screen.findByRole('button', { name: '다시 시도' });
  await user.click(screen.getByRole('tab', { name: /^홈$/ }));
  await screen.findByRole('heading', { name: '홈' });
  await user.click(screen.getByRole('tab', { name: /^일정$/ }));
  const retry = await screen.findByRole('button', { name: '다시 시도' });
  await flushQueryNotifications();
  expect(calls).toBe(1);
  retry.focus();
  await user.keyboard('{Enter}');
  await screen.findByRole('button', { name: '다시 시도' });
  expect(calls).toBe(2);
  await user.click(screen.getByRole('button', { name: '다시 시도' }));
  await screen.findByRole('list', { name: '세션 일정 목록' });
  expect(calls).toBe(3);
});

it.each([false, true])('일정 탭 복귀 후 당길 때만 갱신한다 (stale=%s)', async (stale) => {
  let calls = 0;
  server.use(
    http.get(scheduleUrl, () => {
      calls++;

      return HttpResponse.json(scheduleFixture);
    }),
  );
  const { client, user } = await renderStack('/schedule');
  const list = await screen.findByRole('list', { name: '세션 일정 목록' });
  await user.click(screen.getByRole('tab', { name: /^홈$/ }));
  await screen.findByRole('heading', { name: '홈' });

  if (stale) {
    const key = find9Options().queryKey;
    act(() => {
      client.setQueryData(key, (current) => current, { updatedAt: Date.now() - 31_000 });
    });
  }
  await user.click(screen.getByRole('tab', { name: /^일정$/ }));
  await waitFor(() => expect(list).toBeVisible());
  await flushQueryNotifications();
  expect(calls).toBe(1);
  pullToRefresh(list);
  await waitFor(() => expect(calls).toBe(2));
  await waitFor(() => expect(client.isFetching()).toBe(0));
  expect(screen.getByRole('list', { name: '세션 일정 목록' })).toBe(list);
});

it('MY 오류는 상세 화면에서 돌아와도 수동 재시도 전까지 유지한다', async () => {
  let calls = 0;
  server.use(
    http.get(scoreUrl, () => {
      calls++;

      return calls === 1 ? HttpResponse.json({}, { status: 500 }) : HttpResponse.json(scoreFixture);
    }),
  );
  const { user, actions } = await renderStack('/my');
  await screen.findByText('출석 현황을 불러오지 못했어요');
  await user.click(screen.getByRole('link', { name: '설정' }));
  await waitFor(() => expect(document.title).toBe('설정 | YAPP+'));
  await flushQueryNotifications();
  expect(calls).toBe(1);
  act(() => {
    actions.pop();
  });
  await screen.findByText('출석 현황을 불러오지 못했어요');
  await flushQueryNotifications();
  expect(calls).toBe(1);
  await user.click(screen.getByRole('button', { name: '다시 시도' }));
  await screen.findByText('92점');
  expect(calls).toBe(2);
});

it('성공 cache의 MY 재조회 실패는 기존 점수를 유지하고 다시 당기면 복구한다', async () => {
  let calls = 0;
  server.use(
    http.get(scoreUrl, () => {
      calls++;

      return calls === 2 ? HttpResponse.json({}, { status: 500 }) : HttpResponse.json(scoreFixture);
    }),
  );
  const { client, user, actions } = await renderStack('/my');
  await screen.findByText('92점');

  await act(() =>
    client.invalidateQueries({ queryKey: memberScoreQueryOptions().queryKey, exact: true }),
  );
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.getByText('92점')).toBeVisible();
  expect(calls).toBe(2);

  await user.click(screen.getByRole('link', { name: '설정' }));
  await waitFor(() => expect(document.title).toBe('설정 | YAPP+'));
  act(() => {
    actions.pop();
  });
  const score = await screen.findByText('92점');
  await flushQueryNotifications();
  expect(calls).toBe(2);
  pullToRefresh(score);
  await waitFor(() => expect(calls).toBe(3));
  await waitFor(() => expect(client.isFetching()).toBe(0));
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(await screen.findByText('92점')).toBeVisible();
});

it.each([false, true])(
  '출석 내역에서 MY 복귀 시 점수와 화면을 보존한다 (stale=%s)',
  async (stale) => {
    let calls = 0;
    server.use(
      http.get(scoreUrl, () => {
        calls++;

        return HttpResponse.json({ ...scoreFixture, totalScore: calls === 1 ? 92 : 91 });
      }),
    );
    const { client, user, actions } = await renderStack('/my');
    await screen.findByText('92점');
    const menu = screen.getByRole('link', { name: '출석 내역' });
    await user.click(menu);
    await screen.findByRole('heading', { name: '출석 내역', level: 1 });
    await flushQueryNotifications();
    expect(calls).toBe(1);

    if (stale) {
      const key = memberScoreQueryOptions().queryKey;
      act(() => {
        client.setQueryData(key, (current) => current, { updatedAt: Date.now() - 31_000 });
      });
    }
    act(() => {
      actions.pop();
    });
    await screen.findByText('92점');
    await flushQueryNotifications();
    expect(calls).toBe(1);
    expect(screen.getByRole('link', { name: '출석 내역' })).toBe(menu);
  },
);

it('상세 복귀는 진행 중인 재조회와 요청을 공유하고 이전 점수를 유지한다', async () => {
  let calls = 0;
  const pending = holdResponse();
  server.use(
    http.get(scoreUrl, async () => {
      calls++;

      if (calls > 1) {
        await pending.ready;
      }

      return HttpResponse.json({ ...scoreFixture, totalScore: calls === 1 ? 92 : 91 });
    }),
  );
  const { client, user, actions } = await renderStack('/my');
  await screen.findByText('92점');
  await user.click(screen.getByRole('link', { name: '출석 내역' }));
  await screen.findByRole('heading', { name: '출석 내역', level: 1 });
  const key = memberScoreQueryOptions().queryKey;
  act(() => {
    client.setQueryData(key, (current) => current, { updatedAt: Date.now() - 31_000 });
    void client.refetchQueries({ queryKey: key, exact: true });
  });
  await waitFor(() => expect(calls).toBe(2));
  act(() => {
    actions.pop();
  });
  await waitFor(() => expect(screen.getByText('92점')).toBeVisible());
  await flushQueryNotifications();
  expect(calls).toBe(2);
  pending.release();
  await screen.findByText('91점');
  expect(calls).toBe(2);
});

it('상세 복귀와 MY 새로고침이 다른 탭의 stale 조회를 실행하지 않는다', async () => {
  let scheduleCalls = 0;
  server.use(
    http.get(scheduleUrl, () => {
      scheduleCalls++;

      return HttpResponse.json(scheduleFixture);
    }),
  );
  const { client, user, actions } = await renderStack('/schedule');
  await screen.findByRole('list', { name: '세션 일정 목록' });
  await user.click(screen.getByRole('tab', { name: 'MY' }));
  await screen.findByText('92점');
  await user.click(screen.getByRole('link', { name: '출석 내역' }));
  await screen.findByRole('heading', { name: '출석 내역', level: 1 });
  act(() => {
    client.setQueryData(find9Options().queryKey, (current) => current, {
      updatedAt: Date.now() - 31_000,
    });
    actions.pop();
  });
  await waitFor(() => expect(document.title).toBe('마이페이지 | YAPP+'));
  const invalidate = vi.spyOn(client, 'invalidateQueries');
  pullToRefresh(screen.getByText('92점'));
  await waitFor(() => expect(invalidate).toHaveBeenCalledTimes(2));
  await waitFor(() => expect(client.isFetching()).toBe(0));
  expect(scheduleCalls).toBe(1);
});

it('비활성 탭도 캐시 무효화 후 조회를 유지한다', async () => {
  let calls = 0;
  server.use(
    http.get(scheduleUrl, () => {
      calls++;

      return HttpResponse.json(scheduleFixture);
    }),
  );
  const { client, user } = await renderStack('/schedule');
  const list = await screen.findByRole('list', { name: '세션 일정 목록' });
  await user.click(screen.getByRole('tab', { name: 'MY' }));
  await screen.findByText('92점');
  await act(async () => {
    await client.invalidateQueries({ queryKey: find9Options().queryKey });
  });
  await waitFor(() => expect(calls).toBe(2));
  await user.click(screen.getByRole('tab', { name: '일정' }));
  expect(screen.getByRole('list', { name: '세션 일정 목록' })).toBe(list);
  await flushQueryNotifications();
  expect(calls).toBe(2);
});
