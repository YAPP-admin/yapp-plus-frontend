import { createMemberSettlementStatusHandlers } from './member-settlement-status-handlers';
import { createMemberSettlementSendHandlers } from './member-settlement-send-handlers';
import { createMemberSettlementHandlers } from './member-settlement-handlers';
import { createMemberDiningHandlers } from './member-dining-handlers';
import { createSessionHandlers, currentWeekFixture, scheduleFixture } from './session-handlers';
import { createMemberAttendanceHandlers } from './member-attendance-handlers';
import { createMemberNoticeHandlers } from './member-notice-handlers';
import { createMemberNotificationHandlers } from './member-notification-handlers';
import { createMemberProfileHandlers } from './member-profile-handlers';
import { createApiMockHandlerFactory } from '@yapp-plus/api/mocks';
import { setupServer } from 'msw/node';

export const apiBaseUrl = 'https://api.yapp.test';
const createApiHandlers = createApiMockHandlerFactory(apiBaseUrl);

/** 테스트마다 회원·운영진의 변경 내역을 비우고 기본 API 응답은 파일 안에서 공유합니다. */
export const createTestHandlers = () => [
  ...createMemberProfileHandlers(apiBaseUrl),
  ...createMemberDiningHandlers(apiBaseUrl),
  ...createMemberSettlementStatusHandlers(apiBaseUrl),
  ...createMemberSettlementSendHandlers(apiBaseUrl),
  ...createMemberSettlementHandlers(apiBaseUrl),
  ...createMemberAttendanceHandlers(apiBaseUrl),
  ...createMemberNoticeHandlers(apiBaseUrl),
  ...createMemberNotificationHandlers(apiBaseUrl),
  ...createSessionHandlers(apiBaseUrl, undefined, { currentWeekFixture, scheduleFixture }),
  ...createApiHandlers(),
];

export const server = setupServer(...createTestHandlers());
