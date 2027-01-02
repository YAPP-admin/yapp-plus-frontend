/** 사전 출결 보고 시트의 단계·입력·제출 UI를 검증합니다. */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { currentWeekQueryKey, find6QueryKey } from '@yapp-plus/api/generated';
import { QueryClientProvider } from '@tanstack/react-query';
import { NativeAuthSessionProvider, nativeSessionQueryOptions } from '@/features/auth';
import { createAppQueryClient } from '@/app/providers';
import { configureAnalyticsCapture, type AnalyticsEvent } from '@/shared/lib/analytics/capture';
import { apiBaseUrl, server } from '@/mocks/server';
import { currentWeekFixture } from '@/mocks/session-handlers';
import { http, HttpResponse } from 'msw';
import { holdResponse } from '@/shared/testing/hold-response';
import { useState } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AttendanceReportSheet, type AttendanceReportStep } from './attendance-report-sheet';

vi.mock('@seed-design/stackflow', () => ({ useActivityZIndexBase: () => 200 }));

const reportUrl = `${apiBaseUrl}/api/attendance-reports`;
const weekUrl = `${apiBaseUrl}/api/sessions/current-week`;
const signedIn = {
  status: 'SIGNED_IN' as const,
  reviewTransition: 'NONE' as const,
  session: {
    userId: 1,
    sessionId: 'session-a',
    tokenVersion: 1,
    accessToken: 'test-token',
    expiresAt: 9999999999,
  },
};
const week = {
  ...currentWeekFixture,
  session: {
    ...currentWeekFixture.session,
    date: '2026-11-07',
    startTime: '13:30:00',
  },
};
const onComplete = vi.fn<() => void>();

function SheetFlow({
  onOpenChange,
  initialStep = 'type',
}: {
  onOpenChange: (open: boolean) => void;
  initialStep?: AttendanceReportStep;
}) {
  const [step, setStep] = useState<AttendanceReportStep>(initialStep);

  return (
    <AttendanceReportSheet
      open
      step={step}
      onEditStep={() => setStep('type')}
      onReasonStep={() => setStep('reason')}
      onTypeStep={() => setStep(step === 'type' ? 'entry' : 'type')}
      onComplete={onComplete}
      onOpenChange={onOpenChange}
    />
  );
}

function setup({
  onOpenChange,
  initialStep,
  initialData = false,
}: {
  onOpenChange?: (open: boolean) => void;
  initialStep?: AttendanceReportStep;
  initialData?: boolean;
} = {}) {
  const client = createAppQueryClient();
  client.setQueryData(nativeSessionQueryOptions(true).queryKey, signedIn);

  if (initialData) {
    client.setQueryData(find6QueryKey(), week);
    client.setQueryData(currentWeekQueryKey(), {
      reportId: null,
      type: null,
      types: [],
      reason: null,
      submittedAt: null,
    });
  }
  const capture = vi.fn<(event: AnalyticsEvent) => void>();
  configureAnalyticsCapture(client, capture);
  const view = render(
    <QueryClientProvider client={client}>
      <NativeAuthSessionProvider>
        <SheetFlow
          onOpenChange={onOpenChange ?? vi.fn<(open: boolean) => void>()}
          initialStep={initialStep}
        />
      </NativeAuthSessionProvider>
    </QueryClientProvider>,
  );

  return {
    ...view,
    client,
    capture,
    eventNames: () => capture.mock.calls.map(([event]) => event.name),
  };
}

async function openReasonStep(type = '지각') {
  const user = userEvent.setup();
  (await screen.findByRole('dialog')).style.transform = 'none';
  await user.click(await screen.findByRole('checkbox', { name: type }));
  await user.click(screen.getByRole('button', { name: '다음' }));
  screen.getByRole('dialog').style.transform = 'none';

  return user;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-07T04:29:59.999Z'));
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('YAPPPlusWebView');
  server.use(http.get(weekUrl, () => HttpResponse.json(week)));
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.useRealTimers();
  onComplete.mockReset();
});

it('유형 선택 뒤 사유를 입력해 실제 보고를 제출한다', async () => {
  const request = vi.fn<(body: unknown, authorization: string | null) => void>();
  server.use(
    http.post(reportUrl, async ({ request: incoming }) => {
      request(await incoming.json(), incoming.headers.get('Authorization'));

      return HttpResponse.json({ sessionId: 1, submittedAt: '2026-11-07T04:00:00Z', reportId: 1 });
    }),
  );
  setup();
  const user = await openReasonStep('조퇴');
  const reason = screen.getByRole('textbox', { name: '사유' });

  await user.type(reason, ' 병원 방문 ');
  expect(screen.getByRole('status')).toHaveTextContent('7/30');
  await user.click(screen.getByRole('button', { name: '제출하기' }));

  await waitFor(() => expect(onComplete).toHaveBeenCalledOnce());
  expect(request).toHaveBeenCalledWith(
    { types: ['EARLY_LEAVE'], reason: ' 병원 방문 ' },
    'Bearer test-token',
  );
});

it('유형과 공백 사유는 제출 뒤 오류를 표시하고 요청하지 않는다', async () => {
  const request = vi.fn<() => Response>(() =>
    HttpResponse.json({ sessionId: 1, submittedAt: '2026-11-07T04:00:00Z', reportId: 1 }),
  );
  server.use(http.post(reportUrl, request));
  setup({ initialData: true });
  const user = userEvent.setup();

  (await screen.findByRole('dialog')).style.transform = 'none';
  await user.click(await screen.findByRole('button', { name: '다음' }));
  expect(await screen.findByText('출결 유형을 선택해 주세요.')).toBeVisible();
  const late = screen.getByRole('checkbox', { name: '지각' });
  expect(late).toHaveAttribute('aria-invalid', 'true');
  expect(late).toHaveAccessibleDescription('출결 유형을 선택해 주세요.');
  await user.click(screen.getByRole('checkbox', { name: '결석' }));
  expect(late).toHaveAttribute('aria-invalid', 'false');
  expect(late).not.toHaveAttribute('aria-describedby');
  await user.click(screen.getByRole('button', { name: '다음' }));
  await user.type(screen.getByRole('textbox', { name: '사유' }), '   ');
  await user.click(screen.getByRole('button', { name: '제출하기' }));

  expect(await screen.findByText('사유를 입력해 주세요.')).toBeVisible();
  expect(request).not.toHaveBeenCalled();
});

it('항목의 라벨과 빈 영역을 클릭하고 키보드로 복수 선택·해제한다', async () => {
  setup({ initialData: true });
  const user = userEvent.setup();
  (await screen.findByRole('dialog')).style.transform = 'none';
  const late = await screen.findByRole('checkbox', { name: '지각' });
  const earlyLeave = screen.getByRole('checkbox', { name: '조퇴' });
  const absent = screen.getByRole('checkbox', { name: '결석' });

  await user.click(screen.getByText('지각', { exact: true }));
  expect(late).toBeChecked();

  // 빈 영역을 포함한 항목 전체가 네이티브 input의 label로 연결되어야 합니다.
  const lateLabel = late.closest('label');

  if (!lateLabel) {
    throw new Error('출결 항목 전체를 감싸는 label이 필요합니다.');
  }
  await user.click(lateLabel);
  expect(late).not.toBeChecked();
  expect(late).toHaveFocus();

  await user.keyboard(' ');
  await user.tab();
  expect(earlyLeave).toHaveFocus();
  await user.keyboard(' ');
  expect(late).toBeChecked();
  expect(earlyLeave).toBeChecked();

  await user.tab();
  expect(absent).toHaveFocus();
  await user.keyboard(' ');
  expect(absent).toBeChecked();
  expect(late).not.toBeChecked();
  expect(earlyLeave).not.toBeChecked();
  await user.keyboard(' ');
  expect(absent).not.toBeChecked();
});

it('저장한 복수 유형과 사유로 다시 열고 수정한 결과도 재진입에 반영한다', async () => {
  const first = setup();
  const user = await openReasonStep();
  await user.click(screen.getByRole('button', { name: '이전' }));
  await user.click(screen.getByRole('checkbox', { name: '조퇴' }));
  await user.click(screen.getByRole('button', { name: '다음' }));
  await user.type(screen.getByRole('textbox', { name: '사유' }), '개인 일정');
  await user.click(screen.getByRole('button', { name: '제출하기' }));
  await waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1));
  first.unmount();
  expect(first.eventNames()).not.toContain('attendance_report_abandoned');
  const second = setup({ initialStep: 'entry' });
  (await screen.findByRole('dialog', { name: '보고한 출결 사유예요' })).style.transform = 'none';
  await user.click(screen.getByRole('button', { name: '다시 보고하기' }));
  expect(await screen.findByRole('checkbox', { name: '지각' })).toBeChecked();
  expect(screen.getByRole('checkbox', { name: '조퇴' })).toBeChecked();
  screen.getByRole('dialog').style.transform = 'none';
  await user.click(screen.getByRole('button', { name: '다음' }));
  const reason = screen.getByRole('textbox', { name: '사유' });
  expect(reason).toHaveValue('개인 일정');
  await user.clear(reason);
  await user.type(reason, '병원 방문');
  // oxlint-disable-next-line testing-library/prefer-user-event -- IME 조합 중 Enter 이벤트를 직접 재현합니다.
  expect(fireEvent.keyDown(reason, { key: 'Enter', isComposing: true })).toBe(false);
  await user.click(screen.getByRole('button', { name: '수정하기' }));
  await waitFor(() => expect(onComplete).toHaveBeenCalledTimes(2));
  expect(second.eventNames()).toEqual([
    'attendance_report_reviewed',
    'attendance_report_form_viewed',
    'attendance_report_step_completed',
    'attendance_report_submitted',
  ]);
  second.unmount();
  setup();
  await screen.findByRole('checkbox', { name: '지각' });
  screen.getByRole('dialog').style.transform = 'none';
  await user.click(screen.getByRole('button', { name: '다음' }));
  expect(screen.getByRole('textbox', { name: '사유' })).toHaveValue('병원 방문');
});

it('제출한 보고를 먼저 확인하고 다시 보고하기에서 저장된 값을 수정한다', async () => {
  server.use(
    http.get(`${reportUrl}/current-week`, () =>
      HttpResponse.json({
        reportId: 42,
        types: ['LATE', 'EARLY_LEAVE'],
        type: 'LATE',
        reason: '병원 방문\n교통 지연',
        submittedAt: '2026-11-06T04:29:59.999Z',
      }),
    ),
  );
  setup({ initialStep: 'entry' });
  const dialog = await screen.findByRole('dialog', { name: '보고한 출결 사유예요' });
  dialog.style.transform = 'none';
  expect(screen.getByText('지각')).toBeVisible();
  expect(screen.getByText('조퇴')).toBeVisible();
  expect(screen.getByText('병원 방문 교통 지연')).toHaveTextContent('병원 방문 교통 지연');
  expect(
    screen.getByText('병원 방문 교통 지연').closest('[data-analytics-private]'),
  ).not.toBeNull();
  expect(screen.getByText('1일 전')).toHaveAttribute('datetime', '2026-11-06T04:29:59.999Z');
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: '다시 보고하기' }));
  expect(screen.getByRole('checkbox', { name: '지각' })).toBeChecked();
  expect(screen.getByRole('checkbox', { name: '조퇴' })).toBeChecked();
  await user.click(screen.getByRole('button', { name: '다음' }));
  expect(screen.getByRole('textbox', { name: '사유' })).toHaveValue('병원 방문\n교통 지연');
});

it('보고 내용을 확인하고 닫으면 폼 이탈로 기록하지 않는다', async () => {
  const user = userEvent.setup();
  server.use(
    http.get(`${reportUrl}/current-week`, () =>
      HttpResponse.json({
        reportId: 42,
        types: ['ABSENT'],
        type: 'ABSENT',
        reason: '개인 일정',
        submittedAt: null,
      }),
    ),
  );
  const { capture } = setup({ initialStep: 'entry' });
  const dialog = await screen.findByRole('dialog', { name: '보고한 출결 사유예요' });
  dialog.style.transform = 'none';
  await user.keyboard('{Escape}');
  expect(capture.mock.calls.map(([event]) => event)).toEqual([
    {
      name: 'attendance_report_reviewed',
      properties: { session_id: String(week.session.sessionId) },
    },
  ]);
});

it('신규 작성에서 유형 선택 전에 직접 닫으면 유형 단계 이탈만 추가한다', async () => {
  const user = userEvent.setup();
  const { capture } = setup({ initialStep: 'entry', initialData: true });
  await screen.findByRole('checkbox', { name: '지각' });
  screen.getByRole('dialog').style.transform = 'none';
  await user.keyboard('{Escape}');
  expect(capture).toHaveBeenCalledTimes(2);
  expect(capture).toHaveBeenLastCalledWith({
    name: 'attendance_report_abandoned',
    properties: { session_id: String(week.session.sessionId), is_edit: false, step: 'type' },
  });
});

it('신규 작성에서 단계 왕복은 중복 기록하지 않고 닫은 단계와 세션을 기록한다', async () => {
  const { capture } = setup({ initialStep: 'entry', initialData: true });
  const user = await openReasonStep();
  await user.click(screen.getByRole('button', { name: '이전' }));
  await user.click(screen.getByRole('button', { name: '다음' }));
  await user.keyboard('{Escape}');
  expect(capture.mock.calls.map(([event]) => event)).toEqual([
    {
      name: 'attendance_report_form_viewed',
      properties: { session_id: String(week.session.sessionId), is_edit: false },
    },
    {
      name: 'attendance_report_step_completed',
      properties: { session_id: String(week.session.sessionId), is_edit: false, step: 'type' },
    },
    {
      name: 'attendance_report_abandoned',
      properties: {
        session_id: String(week.session.sessionId),
        is_edit: false,
        step: 'reason',
        report_types: ['LATE'],
      },
    },
  ]);
});

it('기존 보고의 재작성과 단계 왕복에서 각 이벤트를 한 번 기록한다', async () => {
  server.use(
    http.get(`${reportUrl}/current-week`, () =>
      HttpResponse.json({
        reportId: 42,
        types: ['LATE'],
        type: 'LATE',
        reason: '개인 일정',
        submittedAt: null,
      }),
    ),
  );
  const { capture } = setup({ initialStep: 'entry' });
  const dialog = await screen.findByRole('dialog', { name: '보고한 출결 사유예요' });
  dialog.style.transform = 'none';
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: '다시 보고하기' }));
  await user.click(screen.getByRole('button', { name: '다음' }));
  await user.click(screen.getByRole('button', { name: '이전' }));
  await user.click(screen.getByRole('button', { name: '다음' }));
  await user.keyboard('{Escape}');
  expect(capture.mock.calls.map(([event]) => event)).toEqual([
    {
      name: 'attendance_report_reviewed',
      properties: { session_id: String(week.session.sessionId) },
    },
    {
      name: 'attendance_report_form_viewed',
      properties: { session_id: String(week.session.sessionId), is_edit: true },
    },
    {
      name: 'attendance_report_step_completed',
      properties: { session_id: String(week.session.sessionId), is_edit: true, step: 'type' },
    },
    {
      name: 'attendance_report_abandoned',
      properties: {
        session_id: String(week.session.sessionId),
        is_edit: true,
        step: 'reason',
        report_types: ['LATE'],
      },
    },
  ]);
});

it('백그라운드에서 준비되면 전면 복귀 시 한 번만 폼 노출을 기록한다', async () => {
  const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
  const { capture } = setup({ initialStep: 'entry' });
  await screen.findByRole('checkbox', { name: '지각' });
  expect(capture).not.toHaveBeenCalled();
  visibility.mockReturnValue('visible');
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
  expect(capture).toHaveBeenCalledTimes(1);
  visibility.mockReturnValue('hidden');
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
  visibility.mockReturnValue('visible');
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
  expect(capture).toHaveBeenCalledTimes(1);
  expect(capture).toHaveBeenCalledWith({
    name: 'attendance_report_form_viewed',
    properties: { session_id: String(week.session.sessionId), is_edit: false },
  });
});

it('분석 전송 실패에도 작성과 제출이 완료된다', async () => {
  const { capture } = setup({ initialStep: 'entry' });
  capture.mockImplementation(() => {
    throw new Error('분석 전송 실패');
  });
  const user = await openReasonStep();
  await user.type(screen.getByRole('textbox', { name: '사유' }), '개인 일정');
  await user.click(screen.getByRole('button', { name: '제출하기' }));
  await waitFor(() => expect(onComplete).toHaveBeenCalledOnce());
});

it('유형 검증과 제출 실패 후 재시도 성공에 완료 이벤트를 한 번씩 기록한다', async () => {
  let attempts = 0;
  server.use(
    http.post(reportUrl, () => {
      attempts += 1;

      return attempts === 1
        ? HttpResponse.json({ code: 'INVALID_ATTENDANCE_REPORT' }, { status: 400 })
        : HttpResponse.json({ sessionId: 1, submittedAt: '2026-11-07T04:00:00Z', reportId: 1 });
    }),
  );
  const { capture } = setup({ initialStep: 'entry' });
  const user = userEvent.setup();
  (await screen.findByRole('dialog')).style.transform = 'none';
  await user.click(await screen.findByRole('button', { name: '다음' }));
  expect(await screen.findByText('출결 유형을 선택해 주세요.')).toBeVisible();
  expect(capture.mock.calls.map(([event]) => event.name)).toEqual([
    'attendance_report_form_viewed',
  ]);
  await user.click(screen.getByRole('checkbox', { name: '지각' }));
  await user.click(screen.getByRole('button', { name: '다음' }));
  await user.type(screen.getByRole('textbox', { name: '사유' }), '개인 일정');
  await user.click(screen.getByRole('button', { name: '제출하기' }));
  expect(await screen.findByRole('alert')).toBeVisible();
  expect(capture.mock.calls.map(([event]) => event.name)).toEqual([
    'attendance_report_form_viewed',
    'attendance_report_step_completed',
  ]);
  await user.click(screen.getByRole('button', { name: '제출하기' }));
  await waitFor(() => expect(onComplete).toHaveBeenCalledOnce());
  expect(capture.mock.calls.map(([event]) => event)).toEqual([
    {
      name: 'attendance_report_form_viewed',
      properties: { session_id: String(week.session.sessionId), is_edit: false },
    },
    {
      name: 'attendance_report_step_completed',
      properties: { session_id: String(week.session.sessionId), is_edit: false, step: 'type' },
    },
    {
      name: 'attendance_report_submitted',
      properties: {
        session_id: String(week.session.sessionId),
        is_edit: false,
        days_before_session: 0,
        report_types: ['LATE'],
        reason_length: 5,
      },
    },
  ]);
});

it('과거 보고에 사유나 시각이 없으면 안내만 표시한다', async () => {
  server.use(
    http.get(`${reportUrl}/current-week`, () =>
      HttpResponse.json({
        reportId: 42,
        types: ['ABSENT'],
        type: 'ABSENT',
        reason: null,
        submittedAt: null,
      }),
    ),
  );
  setup({ initialStep: 'entry' });
  expect(await screen.findByText('등록된 사유가 없어요.')).toBeVisible();
  expect(screen.getByText('결석')).toBeVisible();
  expect(screen.queryByText(/일 전/)).not.toBeInTheDocument();
});

it('보고 조회 실패를 빈 폼으로 처리하지 않고 재시도로 복구한다', async () => {
  const user = userEvent.setup();
  server.use(http.get(`${reportUrl}/current-week`, () => HttpResponse.json({}, { status: 400 })));
  const { capture, eventNames } = setup();
  expect(await screen.findByText('출결 보고 정보를 불러오지 못했어요')).toBeVisible();
  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  expect(capture).not.toHaveBeenCalled();
  server.use(
    http.get(`${reportUrl}/current-week`, () =>
      HttpResponse.json({
        reportId: 42,
        types: ['ABSENT'],
        type: 'ABSENT',
        reason: null,
        submittedAt: '2026-11-07T04:00:00Z',
      }),
    ),
  );
  screen.getByRole('dialog').style.transform = 'none';
  await user.click(screen.getByRole('button', { name: '보고 다시 확인' }));
  expect(await screen.findByRole('checkbox', { name: '결석' })).toBeChecked();
  await user.click(screen.getByRole('button', { name: '다음' }));
  expect(screen.getByRole('textbox', { name: '사유' })).toHaveValue('');
  expect(screen.getByRole('button', { name: '수정하기' })).toBeVisible();
  expect(eventNames()).toEqual([
    'attendance_report_form_viewed',
    'attendance_report_step_completed',
  ]);
});

it('폼 노출 후 조회 오류를 복구해도 같은 시트의 폼과 유형 완료를 다시 기록하지 않는다', async () => {
  const { client, eventNames } = setup();
  const user = await openReasonStep();
  await user.click(screen.getByRole('button', { name: '이전' }));
  const url = `${reportUrl}/current-week`;
  server.use(http.get(url, () => HttpResponse.json({}, { status: 400 }), { once: true }));
  await act(() => client.resetQueries({ queryKey: currentWeekQueryKey() }));
  const retry = await screen.findByRole('button', { name: '보고 다시 확인' });
  screen.getByRole('dialog').style.transform = 'none';
  await user.click(retry);
  await openReasonStep();
  expect(await screen.findByRole('textbox', { name: '사유' })).toBeVisible();
  expect(eventNames()).toEqual([
    'attendance_report_form_viewed',
    'attendance_report_step_completed',
  ]);
});

it('사유 단계에서 이전으로 돌아와도 유형과 사유를 보존한다', async () => {
  setup({ initialData: true });
  const user = await openReasonStep('결석');
  const reason = screen.getByRole('textbox', { name: '사유' });
  await user.type(reason, '개인 일정');

  await user.click(screen.getByRole('button', { name: '이전' }));
  expect(screen.getByRole('checkbox', { name: '결석' })).toBeChecked();
  await user.click(screen.getByRole('button', { name: '다음' }));
  expect(screen.getByRole('textbox', { name: '사유' })).toHaveValue('개인 일정');
});

it('지각·조퇴를 함께 선택하고 결석으로 전환하면 제목·예시와 선택을 갱신한다', async () => {
  setup({ initialData: true });
  const user = await openReasonStep('지각');
  expect(screen.getByRole('dialog')).toHaveAccessibleName('지각 사유를 입력해 주세요');
  await user.click(screen.getByRole('button', { name: '이전' }));
  await user.click(screen.getByRole('checkbox', { name: '조퇴' }));
  await user.click(screen.getByRole('button', { name: '다음' }));
  expect(screen.getByRole('dialog')).toHaveAccessibleName('지각·조퇴 사유를 입력해 주세요');
  expect(screen.getByText('[예시] 교통 체증으로 지각하고 코딩 테스트로 조퇴합니다.')).toBeVisible();
  await user.click(screen.getByRole('button', { name: '이전' }));
  await user.click(screen.getByRole('checkbox', { name: '결석' }));
  expect(screen.getByRole('checkbox', { name: '지각' })).not.toBeChecked();
  expect(screen.getByRole('checkbox', { name: '조퇴' })).not.toBeChecked();
  await user.click(screen.getByRole('checkbox', { name: '조퇴' }));
  expect(screen.getByRole('checkbox', { name: '결석' })).not.toBeChecked();
});

it('초과 붙여넣기와 blur에서는 오류를 숨기고 제출 후 입력마다 재검증한다', async () => {
  setup({ initialData: true });
  const user = await openReasonStep();
  const reason = screen.getByRole('textbox', { name: '사유' });
  await user.click(reason);
  await user.paste('😀'.repeat(31));
  expect(reason).toHaveValue('😀'.repeat(31));
  expect(screen.getByRole('status')).toHaveTextContent('31/30');
  expect(reason.tagName).toBe('TEXTAREA');
  expect(screen.queryByText('사유는 30자 이내로 입력해 주세요.')).not.toBeInTheDocument();
  await user.tab();
  expect(screen.queryByText('사유는 30자 이내로 입력해 주세요.')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: '제출하기' }));
  expect(screen.getByText('사유는 30자 이내로 입력해 주세요.')).toBeVisible();
  expect(reason).toHaveFocus();
  await user.clear(reason);
  await user.type(reason, '병원');
  expect(screen.queryByText('사유는 30자 이내로 입력해 주세요.')).not.toBeInTheDocument();
});

it('서버 오류는 입력을 유지하고 수동 수정을 허용한다', async () => {
  server.use(
    http.post(reportUrl, () =>
      HttpResponse.json({ code: 'INVALID_ATTENDANCE_REPORT' }, { status: 400 }),
    ),
  );
  setup({ initialData: true });
  const user = await openReasonStep();
  const reason = screen.getByRole('textbox', { name: '사유' });
  await user.type(reason, '교통 지연');
  await user.click(screen.getByRole('button', { name: '제출하기' }));

  expect(await screen.findByRole('alert')).toHaveTextContent('입력한 내용을 확인해 주세요.');
  expect(reason).toHaveValue('교통 지연');
  await user.type(reason, ' 예정');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

it('제출 실패 후 폼을 직접 닫으면 사유 단계 이탈을 기록한다', async () => {
  server.use(http.post(reportUrl, () => HttpResponse.json({}, { status: 400 })));
  const { eventNames, capture } = setup({ initialData: true });
  const user = await openReasonStep();
  await user.type(screen.getByRole('textbox', { name: '사유' }), '교통 지연');
  await user.click(screen.getByRole('button', { name: '제출하기' }));
  await screen.findByRole('alert');
  await user.keyboard('{Escape}');
  expect(eventNames()).toEqual([
    'attendance_report_form_viewed',
    'attendance_report_step_completed',
    'attendance_report_abandoned',
  ]);
  expect(capture.mock.calls.at(-1)?.[0].properties?.step).toBe('reason');
});

it('제출 중에는 시트를 닫지 않고 중복 제출을 막는다', async () => {
  let resolveRequest: (() => void) | undefined;
  const onOpenChange = vi.fn<(open: boolean) => void>();
  const request = vi.fn<() => void>();
  server.use(
    http.post(
      reportUrl,
      () =>
        new Promise((resolve) => {
          request();
          resolveRequest = () =>
            resolve(
              HttpResponse.json({
                sessionId: 1,
                submittedAt: '2026-11-07T04:00:00Z',
                reportId: 1,
              }),
            );
        }),
    ),
  );
  const { eventNames } = setup({ onOpenChange, initialData: true });
  const user = await openReasonStep();
  await user.type(screen.getByRole('textbox', { name: '사유' }), '교통 지연');
  await user.click(screen.getByRole('button', { name: '제출하기' }));

  await waitFor(() => expect(request).toHaveBeenCalledOnce());
  expect(screen.getByRole('button', { name: /제출하기/ })).toBeDisabled();
  await user.keyboard('{Escape}');
  expect(onOpenChange).not.toHaveBeenCalled();
  expect(screen.getByRole('dialog')).toBeVisible();

  act(() => resolveRequest?.());
  await waitFor(() => expect(onComplete).toHaveBeenCalledOnce());
  await user.keyboard('{Escape}');
  expect(onOpenChange).toHaveBeenCalledWith(false);
  expect(eventNames()).not.toContain('attendance_report_abandoned');
});

it('세션이 없으면 작성 폼 노출을 기록하지 않는다', async () => {
  server.use(http.get(weekUrl, () => HttpResponse.json({ ...week, session: null })));
  const { capture } = setup();
  await screen.findByText('이번 주에는 보고할 세션이 없어요.');
  expect(capture).not.toHaveBeenCalled();
});

it('세션 시작 정각부터는 보고 시트를 마감 상태로 표시한다', async () => {
  act(() => {
    vi.setSystemTime(new Date('2026-11-07T04:30:00Z'));
  });
  const { capture } = setup();

  expect(await screen.findByText('사전 출결 보고가 마감됐어요')).toBeVisible();
  expect(capture).not.toHaveBeenCalled();
  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
});

it.each(['type', 'reason'] as const)(
  '조회 중 %s 단계 제목과 스켈레톤을 표시하고 닫기를 허용한다',
  async (initialStep) => {
    const user = userEvent.setup();
    const pending = holdResponse();
    server.use(
      http.get(weekUrl, async () => {
        await pending.ready;

        return HttpResponse.json(week);
      }),
    );
    const onOpenChange = vi.fn<(open: boolean) => void>();
    const { capture, unmount } = setup({ initialStep, onOpenChange });
    expect(
      await screen.findByRole('region', { name: '출결 보고를 준비하고 있어요' }),
    ).toHaveAttribute('aria-busy', 'true');
    expect(
      screen.getByRole('heading', {
        name: initialStep === 'type' ? '출결을 보고해 주세요' : '사유를 입력해 주세요',
      }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    screen.getByRole('dialog').style.transform = 'none';
    await user.keyboard('{Escape}');
    expect(onOpenChange.mock.calls.at(-1)?.[0]).toBe(false);
    unmount();
    pending.release();
    expect(capture).not.toHaveBeenCalled();
  },
);
