/** 상세·제출 이벤트가 허용된 속성과 시각만 사용하는지 검증합니다. */
import { expect, it } from 'vitest';
import { createDiningSubmittedEvent, createDiningViewedEvent } from './dining-analytics';

const dining = {
  afterpartyId: 42,
  state: 'OPEN',
  response: 'UNANSWERED',
  deadline: '2026-12-22T09:30:00Z',
  settlementOpen: false,
  content: '안내',
} as const;
const close = Date.parse(dining.deadline);

it.each(['OPEN', 'CLOSED', 'ENDED'] as const)(
  '서버 조사 상태 %s와 실제 응답 가능 여부를 기록한다',
  (state) => {
    expect(createDiningViewedEvent({ ...dining, state }, close - 1)).toEqual({
      name: 'dining_viewed',
      properties: {
        dining_id: '42',
        survey_status: state,
        has_responded: false,
        can_respond: state === 'OPEN',
      },
    });
  },
);

it('응답자는 수정 가능하며 정산 화면과 마감 시각에는 응답할 수 없다', () => {
  const answered = { ...dining, response: 'NOT_ATTENDING' as const };
  expect(createDiningViewedEvent(answered, close - 1, 'community_list').properties).toEqual({
    dining_id: '42',
    survey_status: 'OPEN',
    source: 'community_list',
    has_responded: true,
    can_respond: true,
  });
  expect(createDiningViewedEvent(dining, close).properties.can_respond).toBe(false);
  expect(
    createDiningViewedEvent({ ...dining, settlementOpen: true }, close - 1).properties.can_respond,
  ).toBe(false);
});

it('서버 저장 시각만으로 소수 시간까지 계산하고 미제공이면 생략한다', () => {
  expect(
    createDiningSubmittedEvent(42, 'ATTENDING', false, dining.deadline, '2026-12-22T08:00:00Z'),
  ).toEqual({
    name: 'dining_rsvp_submitted',
    properties: { dining_id: '42', response: 'ATTENDING', is_edit: false, hours_before_close: 1.5 },
  });
  expect(
    createDiningSubmittedEvent(42, 'NOT_ATTENDING', true, dining.deadline, null).properties,
  ).toEqual({
    dining_id: '42',
    response: 'NOT_ATTENDING',
    is_edit: true,
  });
});
