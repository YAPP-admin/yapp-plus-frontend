/** 사전보고 단계별 허용 속성과 한국 날짜·유형·사유 길이 변환을 검증합니다. */
import { expect, it } from 'vitest';
import type { AttendanceReportInput } from './attendance-report';
import {
  createReportAbandonedEvent,
  createReportFormViewedEvent,
  createReportReviewedEvent,
  createReportStartedEvent,
  createReportStepCompletedEvent,
  createReportSubmittedEvent,
} from './attendance-report-analytics';

const SESSION = { sessionId: 42, date: '2026-11-07', name: '세션 이름' };
const MIDNIGHT = Date.parse('2026-11-07T00:00:00+09:00');

it('홈 진입은 세션이 없거나 날짜가 잘못되어도 확인한 속성만 포함한다', () => {
  expect(createReportStartedEvent(undefined, MIDNIGHT)).toStrictEqual({
    name: 'attendance_report_started',
    properties: { entry: 'home' },
  });
  expect(createReportStartedEvent({ ...SESSION, date: '2026-11-31' }, MIDNIGHT)).toStrictEqual({
    name: 'attendance_report_started',
    properties: { entry: 'home', session_id: '42' },
  });
  expect(createReportStartedEvent(SESSION, MIDNIGHT - 1)).toStrictEqual({
    name: 'attendance_report_started',
    properties: { entry: 'home', session_id: '42', days_before_session: 1 },
  });
});

it('요약 조회에는 세션만 포함하고 작성 단계부터 수정 여부를 구분한다', () => {
  expect(createReportReviewedEvent(42)).toStrictEqual({
    name: 'attendance_report_reviewed',
    properties: { session_id: '42' },
  });

  for (const editing of [true, false]) {
    const properties = { session_id: '42', is_edit: editing };
    expect(createReportFormViewedEvent(42, editing)).toStrictEqual({
      name: 'attendance_report_form_viewed',
      properties,
    });
    expect(createReportStepCompletedEvent(42, editing)).toStrictEqual({
      name: 'attendance_report_step_completed',
      properties: { ...properties, step: 'type' },
    });
  }
});

it('제출은 정렬된 유형과 공백·이모지를 포함한 코드포인트 수만 입력에서 가져온다', () => {
  const input: AttendanceReportInput = { types: ['EARLY_LEAVE', 'LATE'], reason: ' 😀가 ' };
  expect(createReportSubmittedEvent(SESSION, true, input, MIDNIGHT)).toStrictEqual({
    name: 'attendance_report_submitted',
    properties: {
      session_id: '42',
      is_edit: true,
      days_before_session: 0,
      report_types: ['LATE', 'EARLY_LEAVE'],
      reason_length: 4,
    },
  });
});

it('이탈은 유형 미선택과 중복 선택을 구분하고 사유 길이를 포함하지 않는다', () => {
  expect(createReportAbandonedEvent(42, false, 'type', [])).toStrictEqual({
    name: 'attendance_report_abandoned',
    properties: { session_id: '42', is_edit: false, step: 'type' },
  });
  expect(
    createReportAbandonedEvent(42, true, 'reason', ['EARLY_LEAVE', 'LATE', 'LATE']),
  ).toStrictEqual({
    name: 'attendance_report_abandoned',
    properties: {
      session_id: '42',
      is_edit: true,
      step: 'reason',
      report_types: ['LATE', 'EARLY_LEAVE'],
    },
  });
});
