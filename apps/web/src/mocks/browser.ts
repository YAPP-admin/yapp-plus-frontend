import { createTeamAttendanceGalleryHandlers } from './team-attendance-gallery-handlers';
import { createMemberSettlementStatusHandlers } from './member-settlement-status-handlers';
import { createMemberSettlementSendHandlers } from './member-settlement-send-handlers';
import { createMemberSettlementHandlers } from './member-settlement-handlers';
import { createMemberDiningHandlers } from './member-dining-handlers';
import { createNoticeFixtures } from './notice-fixtures';
import { createAttendanceFixtures } from './attendance-fixtures';
import { createSessionFixtures, type SessionFixtures } from './session-fixtures';
import { applyTeamGalleryPreview } from './team-attendance-gallery-preview';
import { createSessionHandlers } from './session-handlers';
import { createMemberAttendanceHandlers } from './member-attendance-handlers';
import { createMemberNoticeHandlers } from './member-notice-handlers';
import { createMemberNotificationHandlers } from './member-notification-handlers';
import { createMemberProfileHandlers } from './member-profile-handlers';
import { client } from '@yapp-plus/api/generated';
import { createApiMockHandlers, onUnhandledApiRequest } from '@yapp-plus/api/mocks';
import { setupWorker } from 'msw/browser';

let startPromise: Promise<void> | undefined;

export function startMocking(): Promise<void> {
  // StrictMode와 여러 소비자가 같은 worker 시작을 기다리도록 한다.
  startPromise ??= (async () => {
    const baseUrl = client.getConfig().baseUrl;

    if (!baseUrl) {
      throw new Error('모킹할 API base URL이 없습니다.');
    }

    const defaultFixtures: SessionFixtures = createSessionFixtures(Date.now());

    // 개발 홈에서 장소 표시와 지도 이동을 바로 확인할 수 있는 시연 좌표다.
    const venue = {
      location: '서울시청',
      roadAddress: '서울특별시 중구 세종대로 110',
      latitude: 37.5665,
      longitude: 126.978,
    };

    if (defaultFixtures.currentWeekFixture.session) {
      Object.assign(defaultFixtures.currentWeekFixture.session, venue);

      for (const session of defaultFixtures.scheduleFixture.sessions) {
        if (session.sessionId === defaultFixtures.currentWeekFixture.session.sessionId) {
          Object.assign(session, venue);
        }
      }
    }
    const params = new URLSearchParams(window.location.search);
    const fixtures = applyTeamGalleryPreview(
      defaultFixtures,
      params.get('teamGalleryPreview') === '1',
    );
    const attendance = createAttendanceFixtures(fixtures);
    const noticeState = params.get('noticeState');
    const worker = setupWorker(
      ...createTeamAttendanceGalleryHandlers(baseUrl, window.location.origin),
      ...createMemberProfileHandlers(baseUrl),
      ...createMemberDiningHandlers(baseUrl),
      ...createMemberSettlementStatusHandlers(baseUrl),
      ...createMemberSettlementSendHandlers(baseUrl),
      ...createMemberSettlementHandlers(baseUrl),
      ...createMemberAttendanceHandlers(
        baseUrl,
        params.get('myState'),
        params.get('attendanceState'),
        attendance,
      ),
      ...createMemberNoticeHandlers(
        baseUrl,
        noticeState,
        noticeState ? undefined : createNoticeFixtures(fixtures),
      ),
      ...createMemberNotificationHandlers(baseUrl),
      ...createSessionHandlers(baseUrl, params.get('scheduleState'), fixtures, attendance),
      ...createApiMockHandlers(baseUrl),
    );
    await worker.start({
      serviceWorker: { url: '/mockServiceWorker.js' },
      onUnhandledRequest: onUnhandledApiRequest(baseUrl),
    });
  })();

  return startPromise;
}
