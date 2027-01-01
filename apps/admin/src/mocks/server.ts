/** 관리자 통합 테스트에서 상태가 있는 API 응답만 매 테스트마다 새로 만듭니다. */
import { createApiMockHandlerFactory } from '@yapp-plus/api/mocks';
import { setupServer } from 'msw/node';

export const apiBaseUrl = 'https://api.yapp.test';

/** 파일 안에서는 기본 응답을 공유하되 알림·뒤풀이·출석 변경 내역은 격리합니다. */
export const createTestHandlers = createApiMockHandlerFactory(apiBaseUrl);
export const server = setupServer(...createTestHandlers());
