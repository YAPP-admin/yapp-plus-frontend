import { createMemberSettlementStatusHandlers } from './member-settlement-status-handlers';
import { createMemberSettlementSendHandlers } from './member-settlement-send-handlers';
import { createMemberSettlementHandlers } from './member-settlement-handlers';
import { createMemberDiningHandlers } from './member-dining-handlers';
import { createSessionHandlers, currentWeekFixture, scheduleFixture } from './session-handlers';
import { createMemberAttendanceHandlers } from './member-attendance-handlers';
import { createMemberNoticeHandlers } from './member-notice-handlers';
import { createMemberNotificationHandlers } from './member-notification-handlers';
import { createMemberProfileHandlers } from './member-profile-handlers';
import { createApiMockHandlers } from '@yapp-plus/api/mocks';
import { setupServer } from 'msw/node';

export const apiBaseUrl = 'https://api.yapp.test';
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
  ...createApiMockHandlers(apiBaseUrl),
];

export const server = setupServer(...createTestHandlers());
