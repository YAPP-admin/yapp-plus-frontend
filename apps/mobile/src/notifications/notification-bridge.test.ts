/** 실제 브리지의 초기 상태와 입력 처리를 SDK 없이 검증합니다. */
import { describe, expect, it, vi } from 'vitest';
import type { AppBridgeState } from '@yapp-plus/app-bridge';
import { nativeAppBridge, pushNotificationState } from '../bridge';

vi.mock('@webview-bridge/react-native', () => ({
  bridge: (
    create: (context: {
      get: () => AppBridgeState;
      set: (value: Partial<AppBridgeState>) => void;
    }) => AppBridgeState,
  ) => {
    let state: AppBridgeState;
    const setState = (value: Partial<AppBridgeState>) => {
      state = { ...state, ...value };
    };
    state = create({ get: () => state, set: setState });
    return { getState: () => state, setState };
  },
  createWebView: () => ({ WebView: () => null }),
}));
// 브리지 초기 상태가 OS 상태를 읽으므로 기존 알림 검증에서도 native 런타임을 격리합니다.
vi.mock('react-native', () => ({ AppState: { currentState: 'active' } }));
vi.mock('react-native-safe-area-context', () => ({ initialWindowMetrics: null }));
vi.mock('../auth/native-auth-runtime', () => ({ authActions: {} }));
vi.mock('../monitoring', () => ({
  flushStartupTiming: () => undefined,
  logStartupStatus: () => undefined,
  reportStartupTiming: () => undefined,
}));
// 알림 브리지 테스트에서는 개발 진단의 Expo 네이티브 의존성을 실행하지 않습니다.
vi.mock('../monitoring/local-startup', () => ({
  localStartupRecorder: {
    recordTiming: () => undefined,
    recordStatus: () => undefined,
    finish: () => undefined,
  },
}));
vi.mock('../location/native-location-runtime', () => ({ locationActions: {} }));
vi.mock('../clipboard/copy-clipboard', () => ({
  copyClipboard: vi.fn<(text: string) => Promise<void>>(),
}));
vi.mock('../photo/native-photo-runtime', () => ({ photoActions: {} }));
vi.mock('./native-registration-sync', () => ({ notificationSettingsActions: {} }));

it('문서 세대 발급 전에는 계측 신호를 받아도 브리지 상태를 바꾸지 않는다', async () => {
  const initial = nativeAppBridge.getState();
  expect(initial.startupDocumentId).toBeNull();
  await initial.reportScreenReady({ documentId: '1', screen: 'home' });
  await initial.reportStartupIssue({ documentId: '', stage: 'auth', outcome: 'failure' });
  expect(nativeAppBridge.getState()).toBe(initial);
});

describe('알림 브리지 처리 확인', () => {
  it('초기 상태는 대기 없음·revision 0이다', () => {
    expect(nativeAppBridge.getState()).toMatchObject({
      notificationOpen: null,
      notificationRevision: 0,
    });
  });

  it('최신 탭의 분석 단계만 유지하고 늦은 열기나 처리 확인 뒤의 도달은 무시한다', async () => {
    pushNotificationState.setPendingNotificationOpen({ messageId: 'progress' });
    nativeAppBridge.setState(pushNotificationState.getNotificationBridgeState());
    const { notificationOpen, markNotificationAnalytics, acknowledgeNotificationOpen } =
      nativeAppBridge.getState();
    if (!notificationOpen) {
      throw new Error('탭 대기 이벤트가 필요합니다.');
    }
    const { eventId } = notificationOpen;
    await markNotificationAnalytics({ eventId: 'old', stage: 'viewed' });
    expect(nativeAppBridge.getState().notificationOpen?.analyticsStage).toBeUndefined();
    await markNotificationAnalytics({ eventId, stage: 'opened' });
    expect(nativeAppBridge.getState().notificationOpen?.analyticsStage).toBe('opened');
    await markNotificationAnalytics({ eventId, stage: 'viewed' });
    await markNotificationAnalytics({ eventId, stage: 'opened' });
    expect(nativeAppBridge.getState().notificationOpen?.analyticsStage).toBe('viewed');
    await acknowledgeNotificationOpen({ eventId });
    await markNotificationAnalytics({ eventId, stage: 'viewed' });
    expect(nativeAppBridge.getState().notificationOpen).toBeNull();
  });

  it('잘못된 입력과 오래된 ack는 새 대기를 지우지 않고 일치하는 ack만 반영한다', async () => {
    pushNotificationState.setPendingNotificationOpen({ messageId: 'first' });
    const first = pushNotificationState.getNotificationBridgeState().notificationOpen;
    pushNotificationState.setPendingNotificationOpen({ messageId: 'second' });
    nativeAppBridge.setState(pushNotificationState.getNotificationBridgeState());
    const current = nativeAppBridge.getState().notificationOpen;
    if (!first || !current) {
      throw new Error('탭 대기 이벤트가 필요합니다.');
    }
    await nativeAppBridge.getState().acknowledgeNotificationOpen({ eventId: '' });
    await nativeAppBridge.getState().acknowledgeNotificationOpen({ eventId: first.eventId });
    expect(nativeAppBridge.getState().notificationOpen).toEqual(current);
    await nativeAppBridge.getState().acknowledgeNotificationOpen({ eventId: current.eventId });
    expect(nativeAppBridge.getState().notificationOpen).toBeNull();
    expect(pushNotificationState.getNotificationBridgeState().notificationOpen).toBeNull();
  });
});
