/** 뒤풀이 응답에서 조사 상태와 문자열 ID만 수집하는지 검증합니다. */
import { fakeAppAfterpartyDetailResponse } from '@yapp-plus/api/generated/faker';
import { expect, it } from 'vitest';
import { createDiningViewedEvent } from './dining-analytics';

it.each(['OPEN', 'CLOSED', 'ENDED'] as const)('서버 조사 상태 %s를 그대로 사용한다', (state) => {
  const dining = { ...fakeAppAfterpartyDetailResponse(), afterpartyId: 42, state, content: '안내' };
  expect(createDiningViewedEvent(dining)).toEqual({
    name: 'dining_viewed',
    properties: { dining_id: '42', survey_status: state },
  });
});
