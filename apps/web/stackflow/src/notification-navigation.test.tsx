/** 실제 Stackflow에 브리지 상태를 공급해 푸시 탐색·중복·인증 대기를 검증합니다. */
import { QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import { SnackbarProvider } from '@yapp-plus/ui';
import type * as BridgeWeb from '@yapp-plus/app-bridge/web';
import type * as AuthFeature from '@/features/auth';
import type { MarkNotificationAnalyticsInput, NotificationOpen } from '@yapp-plus/app-bridge';
import { http, HttpResponse } from 'msw';
import { apiBaseUrl, server } from '@/mocks/server';
import { Suspense } from 'react';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { createAppQueryClient } from '@/app/providers';
import { alertsInfiniteQueryOptions } from '@/pages/alerts';
import { createStackflowApp } from './stack';
import { configureAnalyticsCapture, type AnalyticsEvent } from '@/shared/lib/analytics/capture';

const native = vi.hoisted(() => ({
  phase: 'SIGNED_IN',
  supported: true,
  progressSupported: true,
  snapshot: {
    notificationOpen: null as NotificationOpen | null,
    notificationRevision: 0,
  },
  listeners: new Set<() => void>(),
  authListeners: new Set<() => void>(),
  ack: vi.fn<(input: { eventId: string }) => Promise<void>>(),
}));

vi.mock('@yapp-plus/app-bridge/web', async (importOriginal) => ({
  ...(await importOriginal<typeof BridgeWeb>()),
  getAppBridge: () => ({
    isNativeMethodAvailable: (method: string) =>
      native.supported && (method !== 'markNotificationAnalytics' || native.progressSupported),
    store: {
      getState: () => native.snapshot,
      subscribe: (listener: () => void) => {
        native.listeners.add(listener);

        return () => native.listeners.delete(listener);
      },
    },
    acknowledgeNotificationOpen: native.ack,
    markNotificationAnalytics: ({ eventId, stage }: MarkNotificationAnalyticsInput) => {
      const open = native.snapshot.notificationOpen;

      if (open?.eventId === eventId) {
        native.snapshot = {
          ...native.snapshot,
          notificationOpen: { ...open, analyticsStage: stage },
        };
        native.listeners.forEach((listener) => listener());
      }

      return Promise.resolve();
    },
  }),
}));

vi.mock('@/features/auth', async (importOriginal) => {
  const { useSyncExternalStore } = await import('react');

  return {
    ...(await importOriginal<typeof AuthFeature>()),
    useNativeAuthSession: () => {
      const phase = useSyncExternalStore(
        (listener) => {
          native.authListeners.add(listener);

          return () => native.authListeners.delete(listener);
        },
        () => native.phase,
      );

      return {
        isNative: true,
        phase,
        session: { userId: 1, sessionId: 'session-1' },
        apiOptions: {},
      };
    },
  };
});

const popstateListeners: EventListenerOrEventListenerObject[] = [];
const addWindowListener = window.addEventListener.bind(window);

// 실행 순서에 따라 첫 알림 단언이 Stack의 지연 로딩 비용을 떠안지 않도록 합니다.
beforeAll(async () => {
  await Promise.all([import('./activities/activities'), import('./development/study-navigation')]);
});

beforeEach(() => {
  native.phase = 'SIGNED_IN';
  native.supported = true;
  native.progressSupported = true;
  native.snapshot = { notificationOpen: null, notificationRevision: 0 };
  native.listeners.clear();
  native.authListeners.clear();
  native.ack.mockReset().mockResolvedValue();
  vi.spyOn(window, 'addEventListener').mockImplementation((type, listener, options) => {
    if (type === 'popstate' && listener) {
      popstateListeners.push(listener);
    }
    addWindowListener(type, listener, options);
  });
  window.history.replaceState({}, '', '/');
});

afterEach(() => {
  for (const listener of popstateListeners.splice(0)) {
    window.removeEventListener('popstate', listener);
  }
  vi.restoreAllMocks();
});

const publish = (notificationOpen: NotificationOpen | null, notificationRevision = 0) => {
  act(() => {
    native.snapshot = { notificationOpen, notificationRevision };

    for (const listener of native.listeners) {
      listener();
    }
  });
};

function renderStack() {
  const client = createAppQueryClient();
  const events: AnalyticsEvent[] = [];
  configureAnalyticsCapture(client, (event) => {
    if (event.name.startsWith('notification_')) {
      events.push(event);
    }
  });
  const { Stack, actions } = createStackflowApp({ reducedMotion: true });
  const tree = () => (
    <QueryClientProvider client={client}>
      <SnackbarProvider>
        <Suspense fallback={null}>
          <Stack />
        </Suspense>
      </SnackbarProvider>
    </QueryClientProvider>
  );
  const view = render(tree());

  return { ...view, actions, client, events };
}

it('수신만으로 이동하지 않고 탭은 알림함으로 이동한 뒤 ack한다', async () => {
  renderStack();

  await waitFor(() => expect(native.listeners.size).toBe(1));

  publish(null, 1);
  expect(window.location.pathname).toBe('/');
  expect(native.ack).not.toHaveBeenCalled();

  publish({ eventId: 'open-1', destination: { type: 'ALERTS' } }, 1);
  await waitFor(() => expect(native.ack).toHaveBeenCalledWith({ eventId: 'open-1' }));
  expect(window.location.pathname).toBe('/alerts');
});

const alerts: NotificationOpen = {
  eventId: 'settlement',
  destination: { type: 'ALERTS' },
  analytics: { source: 'SETTLEMENT', settlementKind: 'REMINDER', settlementId: '7' },
};
function changePhase(phase: string) {
  act(() => {
    native.phase = phase;
    native.authListeners.forEach((listener) => listener());
  });
}

it('처리 확인 후 일시 인증 오류가 나도 전면 복귀 시 정산 푸시의 알림함 도달을 기록한다', async () => {
  const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
  const { events } = renderStack();
  publish(alerts);
  await waitFor(() => expect(native.ack).toHaveBeenCalled());
  publish(null);
  changePhase('UNAVAILABLE');
  changePhase('SIGNED_IN');
  await screen.findByText('내일 오후 2시, 정기 세션이 열려요.');
  expect(events.map((e) => e.name)).toEqual(['notification_opened']);
  visibility.mockReturnValue('visible');
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await waitFor(() => expect(events).toHaveLength(2));
  expect(events[1]).toEqual({
    name: 'notification_destination_viewed',
    properties: {
      channel: 'push',
      notification_type: 'SETTLEMENT',
      settlement_kind: 'REMINDER',
      settlement_id: '7',
      destination: 'alerts',
    },
  });
});

it('처리 확인 전 인증 복구와 WebView 재생성이 이어져도 열기와 도달은 한 번씩 기록한다', async () => {
  native.ack.mockImplementation(() => new Promise<void>(() => {}));
  const first = renderStack();
  publish(alerts);
  await waitFor(() => expect(first.events).toHaveLength(2));
  changePhase('UNAVAILABLE');
  changePhase('SIGNED_IN');
  await waitFor(() => expect(native.ack).toHaveBeenCalledTimes(2));
  expect(first.events.map((e) => e.name)).toEqual([
    'notification_opened',
    'notification_destination_viewed',
  ]);
  first.unmount();
  const second = renderStack();
  await waitFor(() => expect(native.ack).toHaveBeenCalledTimes(3));
  await screen.findByText('내일 오후 2시, 정기 세션이 열려요.');
  expect(second.events).toEqual([]);
});

it('기록 단계 미지원 앱도 같은 인증 복구에서 중복 없이 새 탭만 기록한다', async () => {
  native.progressSupported = false;
  const { events } = renderStack();
  publish(alerts);
  await waitFor(() => expect(events).toHaveLength(2));
  changePhase('UNAVAILABLE');
  changePhase('SIGNED_IN');
  await waitFor(() => expect(native.ack).toHaveBeenCalledTimes(2));
  expect(events).toHaveLength(2);
  publish({ ...alerts, eventId: 'another' });
  await waitFor(() => expect(events).toHaveLength(4));
  expect(events[3]?.name).toBe('notification_destination_viewed');
});

it('조회 실패로 화면을 표시하지 못하면 도달은 제외한다', async () => {
  server.use(
    http.get(`${apiBaseUrl}/api/users/me/notifications`, () =>
      HttpResponse.json({ code: 'FAILED' }, { status: 503 }),
    ),
  );
  const { events } = renderStack();
  publish(alerts);
  await screen.findByRole('alert');
  expect(events.map((e) => e.name)).toEqual(['notification_opened']);
});

it('인증 복원 전 탭을 보존하고 준비 후 공지 상세로 이동한다', async () => {
  native.phase = 'LOADING';
  native.snapshot.notificationOpen = {
    eventId: 'cold',
    destination: { type: 'POST', postId: 1 },
  };
  renderStack();
  expect(native.listeners.size).toBe(0);
  expect(native.ack).not.toHaveBeenCalled();

  act(() => {
    native.phase = 'SIGNED_IN';

    for (const listener of native.authListeners) {
      listener();
    }
  });
  await waitFor(() => expect(native.ack).toHaveBeenCalledWith({ eventId: 'cold' }));
  expect(window.location.pathname).toBe('/notices/1');
});

it('같은 대상의 새 탭은 중복 push 없이 ack하고 뒤로가기는 기존 부모로 돌아간다', async () => {
  const { actions } = renderStack();
  publish({ eventId: 'first', destination: { type: 'ALERTS' } });
  await waitFor(() => expect(native.ack).toHaveBeenCalledWith({ eventId: 'first' }));
  publish({ eventId: 'second', destination: { type: 'ALERTS' } });
  await waitFor(() => expect(native.ack).toHaveBeenCalledWith({ eventId: 'second' }));
  publish(null);
  act(() => actions.pop({ animate: false }));
  await waitFor(() => expect(window.location.pathname).toBe('/'));
});

it('이전 ack가 대기 중이어도 새 탭을 이동하고 새 eventId로 확인한다', async () => {
  native.ack.mockImplementation(() => new Promise<void>(() => {}));
  renderStack();
  publish({ eventId: 'first', destination: { type: 'ALERTS' } });
  await waitFor(() => expect(native.ack).toHaveBeenCalledWith({ eventId: 'first' }));
  publish({ eventId: 'second', destination: { type: 'POST', postId: 1 } });
  await waitFor(() => expect(native.ack).toHaveBeenCalledWith({ eventId: 'second' }));
  expect(window.location.pathname).toBe('/notices/1');
});

it('구버전 앱은 알림 메서드를 호출하거나 상태를 구독하지 않는다', () => {
  native.supported = false;
  native.snapshot.notificationOpen = { eventId: 'old', destination: { type: 'ALERTS' } };
  renderStack();
  expect(native.listeners.size).toBe(0);
  expect(native.ack).not.toHaveBeenCalled();
});

it('수신 revision은 숨겨진 알림 목록을 stale로 만들고 재진입할 때 갱신한다', async () => {
  const { client, actions } = renderStack();
  const options = alertsInfiniteQueryOptions();
  await client.fetchInfiniteQuery(options);
  expect(client.getQueryState(options.queryKey)?.isInvalidated).toBe(false);

  publish(null, 1);
  await waitFor(() => expect(client.getQueryState(options.queryKey)?.isInvalidated).toBe(true));
  expect(window.location.pathname).toBe('/');

  await act(() => actions.push('Alerts', {}, { animate: false }));
  await waitFor(() => expect(client.getQueryState(options.queryKey)?.isInvalidated).toBe(false));
});

it('잘못된 이동 대상은 무시하고 로그아웃하면 브리지 구독을 해제한다', async () => {
  const view = renderStack();
  publish({ eventId: 'invalid', destination: { type: 'POST', postId: -1 } });
  await waitFor(() => expect(native.listeners.size).toBe(1));
  expect(native.ack).not.toHaveBeenCalled();
  expect(window.location.pathname).toBe('/');

  act(() => {
    native.phase = 'SIGNED_OUT';

    for (const listener of native.authListeners) {
      listener();
    }
  });
  expect(native.listeners.size).toBe(0);
  publish({ eventId: 'after-logout', destination: { type: 'ALERTS' } });
  expect(native.ack).not.toHaveBeenCalled();
  view.unmount();
});

it('로그인 경로의 콜드 스타트는 기존 Tabs 복원을 기다린 뒤 탭을 처리한다', async () => {
  window.history.replaceState({}, '', '/login');
  native.snapshot.notificationOpen = {
    eventId: 'login-cold',
    destination: { type: 'POST', postId: 1 },
  };
  const { actions } = renderStack();
  await waitFor(() => expect(native.ack).toHaveBeenCalledWith({ eventId: 'login-cold' }));
  expect(window.location.pathname).toBe('/notices/1');
  publish(null);
  act(() => actions.pop({ animate: false }));
  await waitFor(() => expect(window.location.pathname).toBe('/'));
});
