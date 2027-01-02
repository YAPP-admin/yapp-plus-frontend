/** 출석 시트, 팀 사진 제출과 모아보기의 화면 연결을 검증합니다. */
import { renderStack, waitForTopHeading, teamMembers, stackMocks } from './stack-test-utils';
import { find8QueryKey, find7QueryKey, read1QueryKey } from '@yapp-plus/api/generated';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { apiBaseUrl, server } from '@/mocks/server';
import { fakeUserTeamPhotoDetailResponse } from '@yapp-plus/api/generated/faker';
import { currentWeekFixture } from '@/mocks/session-handlers';
import { createTeamAttendanceGalleryHandlers } from '@/mocks/team-attendance-gallery-handlers';
import { koreanDateString } from '@/shared/lib/korean-date-time';
import type { AnalyticsEvent } from '@/shared/lib/analytics/capture';
import { http, HttpResponse } from 'msw';

// Vite의 최초 모듈 변환 시간은 화면 탐색 검증 시간과 분리합니다.
import './activities/activities';
import './activities/team-attendance-gallery-activities';
import './development/study-navigation';

const { photoBridge } = stackMocks;

it('출석 시트를 뒤로가기로 닫고 다시 열면 입력을 초기화한다', async () => {
  window.history.replaceState({}, '', '/?session=team');
  const user = userEvent.setup();
  renderStack({ reducedMotion: false });
  const home = within(await waitForTopHeading('홈'));
  await user.click(home.getByRole('button', { name: '정기 세션 화면으로 전환' }));
  await user.click(home.getByRole('button', { name: '출석하기' }));
  const input = await screen.findByRole('textbox', { name: '출석 코드 1번째 자리' });
  await user.type(input, '7');
  await waitFor(() => expect(window.location.pathname).toBe('/attendance/code'));
  await waitFor(() =>
    expect(document.querySelector('[data-global-transition-state]')).toHaveAttribute(
      'data-global-transition-state',
      'enter-done',
    ),
  );
  window.history.back();
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(window.location.pathname).toBe('/');
  await user.click(home.getByRole('button', { name: '출석하기' }));
  expect(await screen.findByRole('textbox', { name: '출석 코드 1번째 자리' })).toHaveValue('');
  await user.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(window.location.pathname).toBe('/');
}, 15000);

it('기존 보고의 단계별 뒤로가기는 초안을 보존하고 조회 원본으로 돌아간다', async () => {
  window.history.replaceState({}, '', '/attendance/report');
  server.use(
    http.get(`${apiBaseUrl}/api/sessions/current-week`, () =>
      HttpResponse.json({
        ...currentWeekFixture,
        session: { ...currentWeekFixture.session, date: '2099-11-07', startTime: '13:30:00' },
      }),
    ),
    http.get(`${apiBaseUrl}/api/attendance-reports/current-week`, () =>
      HttpResponse.json({
        reportId: 42,
        types: ['LATE'],
        type: 'LATE',
        reason: '기존 사유',
        submittedAt: null,
      }),
    ),
  );
  const user = userEvent.setup();
  const capture = vi.fn<(event: AnalyticsEvent) => void>();
  renderStack({ native: true, capture });
  const dialog = await screen.findByRole(
    'dialog',
    { name: '보고한 출결 사유예요' },
    { timeout: 5000 },
  );
  dialog.style.transform = 'none';
  await user.click(screen.getByRole('button', { name: '다시 보고하기' }));
  await user.click(await screen.findByRole('button', { name: '다음' }));
  const reason = await screen.findByRole('textbox', { name: '사유' });
  await user.clear(reason);
  await user.type(reason, '새 사유');
  await user.click(screen.getByRole('button', { name: '이전' }));
  await waitFor(() => expect(screen.getByRole('checkbox', { name: '지각' })).toBeChecked());
  window.history.back();
  expect(await screen.findByText('기존 사유')).toBeVisible();
  await user.click(screen.getByRole('button', { name: '다시 보고하기' }));
  await user.click(await screen.findByRole('button', { name: '다음' }));
  expect(await screen.findByRole('textbox', { name: '사유' })).toHaveValue('새 사유');
  expect(
    capture.mock.calls
      .map(([event]) => event)
      .filter(({ name }) => name.startsWith('attendance_report_')),
  ).toEqual([
    {
      name: 'attendance_report_reviewed',
      properties: { session_id: String(currentWeekFixture.session.sessionId) },
    },
    {
      name: 'attendance_report_form_viewed',
      properties: { session_id: String(currentWeekFixture.session.sessionId), is_edit: true },
    },
    {
      name: 'attendance_report_step_completed',
      properties: {
        session_id: String(currentWeekFixture.session.sessionId),
        is_edit: true,
        step: 'type',
      },
    },
  ]);
}, 15000);

it.each([
  ['앨범에서 선택하기', 'library'],
  ['직접 사진 찍기', 'camera'],
] as const)(
  '반려 결과에서 %s 취소·재선택·재제출·홈 복귀를 연결한다',
  async (label, source) => {
    localStorage.clear();
    vi.stubEnv('DEV', false);
    vi.stubEnv('VITE_API_MOCKING', 'false');
    photoBridge.pick.mockResolvedValueOnce({ status: 'CANCELLED' }).mockResolvedValueOnce({
      status: 'SUCCESS',
      photo: {
        filename: 'team-attendance.jpg',
        contentType: 'image/jpeg',
        sizeBytes: 4,
        width: 1,
        height: 1,
        base64: '/9j/2Q==',
      },
    });
    let submitted = false;
    let uploadedBytes = 0;
    const requests: string[] = [];
    const submitBody = vi.fn<(body: unknown) => void>();
    const endpoint = `${apiBaseUrl}/api/sessions/42/team-attendance-photos`;
    const teamSession = {
      ...currentWeekFixture.session,
      sessionId: 42,
      type: 'TEAM',
      date: koreanDateString(Date.now()),
      endDate: koreanDateString(Date.now()),
      dayOfWeek: 'THURSDAY',
      startTime: '00:00',
      endTime: '23:59:59',
    };
    server.use(
      http.get(`${apiBaseUrl}/api/generations/current/sessions`, () =>
        HttpResponse.json({ generationId: 28, generationNumber: 28, sessions: [teamSession] }),
      ),
      http.get(`${apiBaseUrl}/api/attendance-history`, () =>
        HttpResponse.json({
          summary: { totalSessionCount: 1, startedSessionCount: 1 },
          nextCursor: null,
          items: [
            {
              sessionId: 42,
              sessionName: '팀 세션',
              attendanceDetails: ['UNDECIDED'],
              staffDecisionStatus: submitted ? 'PENDING' : 'REJECTED',
            },
          ],
        }),
      ),
      http.get(`${apiBaseUrl}/api/sessions/current-week`, () =>
        HttpResponse.json({
          ...currentWeekFixture,
          weekStartDate: teamSession.date,
          weekEndDate: koreanDateString(Date.now() + 6 * 86_400_000),
          session: {
            ...teamSession,
            attendanceStatus: submitted ? 'PENDING_APPROVAL' : 'REJECTED',
            canSubmitTeamPhoto: !submitted,
          },
        }),
      ),
      http.get(endpoint, () =>
        HttpResponse.json({
          photo: submitted
            ? {
                photoId: 1,
                teamId: 1,
                teamName: 'Web 팀',
                status: 'PENDING',
                imageUrl: null,
                imageUrlExpiresAt: null,
                rejectionReason: null,
                uploadedAt: '2026-11-24T05:00:00Z',
                uploadedTime: '14:00',
                submittedAt: '2026-11-24T05:00:00Z',
                uploader: { userId: 1, name: '김야뿌' },
                selectedMemberCount: 2,
                selectedMe: true,
              }
            : {
                photoId: 200,
                teamId: 1,
                teamName: 'Web 팀',
                status: 'REJECTED',
                imageUrl: null,
                imageUrlExpiresAt: null,
                rejectionReason: null,
                uploadedAt: '2026-11-26T05:00:00Z',
                uploadedTime: '14:00',
                submittedAt: '2026-11-26T05:00:00Z',
                uploader: { userId: 1, name: '김야뿌' },
                selectedMemberCount: 2,
                selectedMe: true,
              },
        }),
      ),
      http.post(`${endpoint}/presign`, () => {
        requests.push('presign');

        return HttpResponse.json({
          imageKey: 'test-image',
          uploadUrl: 'https://storage.test/team-photo',
          signedHeaders: { 'Content-Type': 'image/jpeg' },
          expiresAt: '2026-11-24T05:05:00Z',
        });
      }),
      http.put('https://storage.test/team-photo', async ({ request }) => {
        uploadedBytes = (await request.arrayBuffer()).byteLength;
        requests.push('put');

        return new HttpResponse(null, { status: 200 });
      }),
      http.post(endpoint, async ({ request }) => {
        requests.push('submit');
        submitBody(await request.json());
        submitted = true;

        return HttpResponse.json(
          { photoId: 1, submittedAt: '2026-11-24T05:00:00Z', status: 'PENDING' },
          { status: 201 },
        );
      }),
    );
    const user = userEvent.setup();
    const events: AnalyticsEvent[] = [];
    renderStack({
      native: true,
      reducedMotion: false,
      staleTime: Infinity,
      capture(event) {
        if (event.name.startsWith('team_cert_')) {
          events.push(event);

          // 전송 오류가 사진 선택이나 접수 완료 화면 전환을 막지 않아야 한다.
          throw new Error('전송 실패');
        }
      },
    });
    const result = await screen.findByRole(
      'dialog',
      { name: '팀 세션 인증이 반려됐어요' },
      { timeout: 5000 },
    );
    await waitFor(() =>
      expect(localStorage.getItem('yapp-plus:team-attendance:shown:v2:1')).toContain('200'),
    );
    result.style.transform = 'none';
    await user.click(within(result).getByRole('button', { name: '다시 업로드하기' }));
    await waitFor(() => expect(window.location.pathname).toBe('/team-attendance/guide'));

    // happy-dom은 Drawer의 기본 transform을 계산하지 않는다.
    (await screen.findByRole('dialog')).style.transform = 'none';
    await user.click(await screen.findByRole('button', { name: label }));
    await waitFor(() => expect(photoBridge.pick).toHaveBeenCalledTimes(1));
    expect(window.location.pathname).toBe('/team-attendance/guide');
    const started = { name: 'team_cert_started', properties: { session_id: '42' } };
    expect(events).toStrictEqual([started]);
    await user.click(await screen.findByRole('button', { name: label }));
    await screen.findByRole('form', { name: '팀 인증 사진 제출' });
    expect(events).toStrictEqual([started, started]);
    expect(photoBridge.pick).toHaveBeenNthCalledWith(2, { source });
    expect(requests).toEqual([]);
    expect(screen.getByRole('checkbox', { name: /김야뿌/ })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: /김야뿌/ })).toBeDisabled();
    await user.click(screen.getByRole('checkbox', { name: /강야뿌/ }));
    await user.click(screen.getByRole('button', { name: '인증 사진 제출하기' }));
    await waitFor(() => expect(requests).toEqual(['presign', 'put', 'submit']));
    await waitFor(() =>
      expect(document.querySelector('[data-global-transition-state]')).toHaveAttribute(
        'data-global-transition-state',
        'enter-done',
      ),
    );
    expect(await screen.findByRole('heading', { name: '인증 사진을 올렸어요!' })).toBeVisible();
    expect(requests).toEqual(['presign', 'put', 'submit']);
    expect(uploadedBytes).toBe(4);
    expect(submitBody).toHaveBeenCalledExactlyOnceWith({
      imageKey: 'test-image',
      selectedMembershipIds: [2, 1],
    });
    await user.click(screen.getByRole('link', { name: '확인' }));
    const returnedHome = within(await waitForTopHeading('홈'));
    expect(await returnedHome.findByText('운영진이 확인하고 있어요')).toBeVisible();
    const minutesFromStart: unknown = expect.any(Number);
    expect(events).toStrictEqual([
      started,
      started,
      {
        name: 'team_cert_submitted',
        properties: {
          session_id: '42',
          team_id: '1',
          tagged_member_count: 2,
          team_size: 2,
          is_resubmission: true,
          minutes_from_start: minutesFromStart,
        },
      },
    ]);
    expect(
      screen.queryByRole('dialog', { name: '팀 세션 인증이 반려됐어요' }),
    ).not.toBeInTheDocument();
    expect(localStorage.getItem('yapp-plus:team-attendance:shown:v2:1')).toContain('200');
    localStorage.clear();
    expect(
      returnedHome.queryByRole('button', { name: '인증 사진 업로드하기' }),
    ).not.toBeInTheDocument();
  },
  15000,
);

it('팀원 조회 실패는 사진 선택을 유지한 채 화면 안 오류 UI로 교체하고 수동 재시도로 폼을 연다', async () => {
  vi.stubEnv('DEV', false);
  vi.stubEnv('VITE_API_MOCKING', 'false');
  photoBridge.pick.mockResolvedValue({
    status: 'SUCCESS',
    photo: {
      filename: 'team-attendance.jpg',
      contentType: 'image/jpeg',
      sizeBytes: 4,
      width: 1,
      height: 1,
      base64: '/9j/2Q==',
    },
  });
  server.use(
    http.get(`${apiBaseUrl}/api/sessions/current-week`, () =>
      HttpResponse.json({
        ...currentWeekFixture,
        session: {
          ...currentWeekFixture.session,
          sessionId: 42,
          type: 'TEAM',
          attendanceStatus: 'AVAILABLE',
          canSubmitTeamPhoto: true,
        },
      }),
    ),
    http.get(`${apiBaseUrl}/api/sessions/42/team-members`, () =>
      HttpResponse.json({ code: 'UNAVAILABLE' }, { status: 500 }),
    ),
  );
  const user = userEvent.setup();
  renderStack({ native: true, staleTime: Infinity });
  const home = within(await waitForTopHeading('홈'));
  await user.click(await home.findByRole('button', { name: '인증 사진 업로드하기' }));
  (await screen.findByRole('dialog')).style.transform = 'none';
  await user.click(await screen.findByRole('button', { name: '앨범에서 선택하기' }));

  expect(await screen.findByRole('heading', { name: '팀원을 불러오지 못했어요' })).toBeVisible();
  expect(screen.getByRole('heading', { name: '팀 세션 인증' })).toBeVisible();
  expect(screen.getByRole('button', { name: '뒤로가기' })).toBeEnabled();
  expect(screen.queryByRole('form', { name: '팀 인증 사진 제출' })).not.toBeInTheDocument();
  let release: (() => void) | undefined;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  server.use(
    http.get(`${apiBaseUrl}/api/sessions/42/team-members`, async () => {
      await pending;

      return HttpResponse.json(teamMembers);
    }),
  );
  await user.click(screen.getByRole('button', { name: '팀원 다시 확인' }));
  expect(await screen.findByRole('region', { name: '팀원을 불러오고 있어요' })).toHaveAttribute(
    'aria-busy',
    'true',
  );
  const previewUrl = screen.getByAltText('선택한 팀 인증 사진').getAttribute('src');
  expect(screen.getByRole('button', { name: '뒤로가기' })).toBeEnabled();
  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  release?.();
  expect(await screen.findByRole('form', { name: '팀 인증 사진 제출' })).toBeVisible();
  expect(screen.getByAltText('선택한 팀 인증 사진')).toHaveAttribute('src', previewUrl);
});

it('팀 안내 시트는 사진 도구를 열기 전까지 홈 위에 유지한다', async () => {
  window.history.replaceState({}, '', '/?session=team');
  const user = userEvent.setup();
  renderStack({ reducedMotion: false });
  const home = within(await waitForTopHeading('홈'));
  await user.click(home.getByRole('button', { name: '인증 사진 올리기' }));
  await screen.findByRole('button', { name: '앨범에서 선택하기' });
  await waitFor(() => expect(window.location.pathname).toBe('/team-attendance/guide'));
  await waitFor(() =>
    expect(document.querySelector('[data-global-transition-state]')).toHaveAttribute(
      'data-global-transition-state',
      'enter-done',
    ),
  );
  window.history.back();
  await waitFor(() => expect(window.location.pathname).toBe('/'));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
}, 15000);

it('출결 보고 시트에서 실제 제출하면 홈으로 돌아가고 알림을 표시한다', async () => {
  const user = userEvent.setup();
  const sessionTimestamp = Date.now() + 86_400_000;
  const weekStartDate = koreanDateString(sessionTimestamp);
  server.use(
    http.get(`${apiBaseUrl}/api/sessions/current-week`, () =>
      HttpResponse.json({
        ...currentWeekFixture,
        weekStartDate,
        weekEndDate: koreanDateString(sessionTimestamp + 6 * 86_400_000),
        session: {
          ...currentWeekFixture.session,
          date: weekStartDate,
          startTime: '23:59:59',
        },
      }),
    ),
  );
  window.history.replaceState({}, '', '/attendance/report');
  renderStack({ native: true });
  await user.click(await screen.findByRole('checkbox', { name: '결석' }, { timeout: 5000 }));
  await user.click(screen.getByRole('button', { name: '다음' }));
  await user.type(await screen.findByRole('textbox', { name: '사유' }), '개인 일정');
  await user.click(screen.getByRole('button', { name: '제출하기' }));
  expect(await screen.findByText('출결 보고를 완료했어요')).toBeVisible();
  await waitFor(() => expect(window.location.pathname).toBe('/'));
  await user.click(screen.getByRole('button', { name: '확인' }));
  await waitFor(() => expect(screen.queryByText('출결 보고를 완료했어요')).not.toBeInTheDocument());
});

it('일반 브라우저의 출결 보고 직접 진입은 목업 설정과 무관하게 로그인 안내를 표시한다', async () => {
  window.history.replaceState({}, '', '/attendance/report');
  renderStack();
  expect(
    await screen.findByText('YAPP+ 앱에 로그인한 후 사전 출결 보고를 할 수 있어요.'),
  ).toBeVisible();
  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
});

it('일반 브라우저의 출석 시트 직접 진입에서는 로그인 안내와 비활성 제출을 제공한다', async () => {
  vi.stubEnv('VITE_API_MOCKING', 'false');
  window.history.replaceState({}, '', '/attendance/code');
  renderStack();
  expect(await screen.findByText('앱에 로그인한 후 출석해 주세요.')).toBeVisible();
  expect(screen.getByRole('button', { name: '확인' })).toBeDisabled();
});

it.each([
  { dev: true, mocking: 'false' },
  { dev: false, mocking: 'true' },
])('대상과 선택 사진 없는 팀 사진 URL은 환경에 관계없이 차단한다: %j', async ({ dev, mocking }) => {
  vi.stubEnv('DEV', dev);
  vi.stubEnv('VITE_API_MOCKING', mocking);
  window.history.replaceState({}, '', '/team-attendance/upload');
  renderStack();
  expect(await screen.findByText('페이지를 찾을 수 없어요')).toBeVisible();
  expect(screen.queryByRole('button', { name: '인증 사진 선택' })).not.toBeInTheDocument();
});

it.each(['/team-attendance/complete', '/team-attendance/error', '/team-attendance/guide'])(
  '대상·접수 정보 없는 경로 또는 개발용 오류 화면은 운영에서 차단한다: %s',
  async (path) => {
    vi.stubEnv('DEV', false);
    window.history.replaceState({}, '', path);
    renderStack();
    expect(await screen.findByText('페이지를 찾을 수 없어요')).toBeVisible();
  },
);

it('접수 정보 없는 완료 URL은 성공을 표시하지 않는다', async () => {
  window.history.replaceState({}, '', '/team-attendance/complete');
  renderStack();
  expect(await screen.findByText('페이지를 찾을 수 없어요')).toBeVisible();
  expect(screen.queryByText('인증 사진을 올렸어요!')).not.toBeInTheDocument();
});

it('팀 인증 안내는 촬영 권한 거절 시 실패 안내와 분류만 기록한다', async () => {
  const user = userEvent.setup();
  vi.stubEnv('DEV', false);
  vi.stubEnv('VITE_API_MOCKING', 'false');
  window.history.replaceState({}, '', '/team-attendance/guide?sessionId=42');
  photoBridge.pick.mockResolvedValue({
    status: 'ERROR',
    code: 'PERMISSION_DENIED',
    canAskAgain: true,
  });
  const events: AnalyticsEvent[] = [];
  renderStack({ native: true, capture: (event) => events.push(event) });
  expect(await screen.findByRole('button', { name: '앨범에서 선택하기' })).toBeEnabled();
  expect(screen.getByRole('button', { name: '직접 사진 찍기' })).toBeEnabled();
  screen.getByRole('dialog').style.transform = 'none';
  await user.click(screen.getByRole('button', { name: '직접 사진 찍기' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('카메라 접근을 허용해 주세요');
  expect(events.filter(({ name }) => name.startsWith('team_cert_'))).toStrictEqual([
    { name: 'team_cert_started', properties: { session_id: '42' } },
    { name: 'team_cert_upload_failed', properties: { error_type: 'permission_denied' } },
  ]);
});

it.each([
  { native: false, staticMode: 'false' },
  { native: true, staticMode: 'true' },
])(
  '로그인하지 않은 브라우저 또는 정적 모드는 팀 안내 직접 진입을 차단한다: %j',
  async ({ native, staticMode }) => {
    vi.stubEnv('DEV', false);
    vi.stubEnv('VITE_API_MOCKING', 'false');
    vi.stubEnv('VITE_STATIC_CONTENT', staticMode);
    window.history.replaceState({}, '', '/team-attendance/guide?sessionId=42');
    renderStack({ native });
    expect(await screen.findByText('페이지를 찾을 수 없어요')).toBeVisible();
    expect(screen.queryByRole('button', { name: '앨범에서 선택하기' })).not.toBeInTheDocument();
  },
);

it('운영 로그인 상태여도 접수 정보 없는 완료 단계는 성공을 표시하지 않는다', async () => {
  vi.stubEnv('DEV', false);
  vi.stubEnv('VITE_API_MOCKING', 'false');
  window.history.replaceState({}, '', '/team-attendance/upload?sessionId=42&stage=complete');
  renderStack({ native: true });
  expect(await screen.findByText('페이지를 찾을 수 없어요')).toBeVisible();
  expect(screen.queryByText('인증 사진을 올렸어요!')).not.toBeInTheDocument();
});

it('홈의 제출 사진은 browser back·상단 뒤로가기로 뷰어만 닫고 같은 홈을 유지한다', async () => {
  const user = userEvent.setup();
  const photo = {
    ...fakeUserTeamPhotoDetailResponse(),
    photoId: 123,
    status: 'PENDING',
    imageUrl: 'https://image.yapp.test/team.jpg',
    uploader: { userId: 1, name: '김야뿌' },
    uploadedTime: '14:00',
    selectedMemberCount: 3,
  };
  server.use(
    http.get(`${apiBaseUrl}/api/sessions/current-week`, () =>
      HttpResponse.json({
        ...currentWeekFixture,
        session: {
          ...currentWeekFixture.session,
          sessionId: 42,
          type: 'TEAM',
          attendanceStatus: 'PENDING_APPROVAL',
          canSubmitTeamPhoto: false,
        },
      }),
    ),
    http.get(`${apiBaseUrl}/api/sessions/42/team-attendance-photos`, () =>
      HttpResponse.json({ photo }),
    ),
  );
  renderStack({ native: true, staleTime: Infinity });
  const trigger = await screen.findByRole('button', { name: '제출한 팀 인증 사진 전체보기' });
  const before = window.history.length;
  await user.click(trigger);
  const viewer = await screen.findByRole('dialog', { name: '이미지 전체보기' });
  expect(within(viewer).getByAltText('제출한 팀 인증 사진')).toHaveAttribute('src', photo.imageUrl);
  await waitFor(() => expect(window.history.length).toBe(before + 1));
  window.history.back();
  await waitFor(() =>
    expect(screen.queryByRole('dialog', { name: '이미지 전체보기' })).not.toBeInTheDocument(),
  );
  expect(window.location.pathname).toBe('/');
  expect(screen.getByText('14:00 김야뿌 업로드 (참석 3명)')).toBeVisible();
  window.history.forward();
  await screen.findByRole('dialog', { name: '이미지 전체보기' });
  await user.click(screen.getByRole('button', { name: '전체보기 뒤로가기' }));
  await waitFor(() =>
    expect(screen.queryByRole('dialog', { name: '이미지 전체보기' })).not.toBeInTheDocument(),
  );
  expect(window.location.pathname).toBe('/');
  expect(trigger).toBeVisible();
});

/** 생성 API 경로와 실제 Stackflow Activity를 함께 사용해 모아보기 이동을 검증합니다. */
it('인증 목록에서 사진을 찾아 상세 뷰어를 닫은 뒤 목록으로 돌아간다', async () => {
  const user = userEvent.setup();
  server.use(...createTeamAttendanceGalleryHandlers(apiBaseUrl, 'https://assets.test'));
  window.history.replaceState({}, '', '/team-attendance/proofs');
  const scroll = vi.spyOn(HTMLElement.prototype, 'scrollIntoView');
  const { queryClient } = renderStack();
  const gallery = within(await waitForTopHeading('팀 세션 인증'));
  await user.click(await gallery.findByRole('link', { name: /웹 1팀/ }));
  await waitFor(() => {
    expect(window.location.pathname).toBe('/team-attendance/proofs/701');
    expect(new URLSearchParams(window.location.search).get('photoId')).toBe('101');
  });
  const photoQuery = { name: /웹 1팀.*(사진|전체)/ };
  const openPhoto = await screen.findByRole('button', photoQuery);
  const card = screen
    .getAllByRole('article')
    .find((article) => within(article).queryByRole('button', photoQuery) === openPhoto);
  expect(card).toBeInTheDocument();
  await waitFor(() => expect(scroll.mock.contexts).toContain(card));
  await user.click(openPhoto);
  expect(await screen.findByRole('dialog', { name: '이미지 전체보기' })).toBeVisible();
  await user.click(screen.getByRole('button', { name: '전체보기 뒤로가기' }));
  await waitFor(() =>
    expect(screen.queryByRole('dialog', { name: '이미지 전체보기' })).not.toBeInTheDocument(),
  );
  await user.click(openPhoto);
  expect(await screen.findByRole('dialog', { name: '이미지 전체보기' })).toBeVisible();
  let releaseGallery: (() => void) | undefined;
  const galleryPending = new Promise<void>((resolve) => {
    releaseGallery = resolve;
  });
  server.use(
    http.get(`${apiBaseUrl}/api/sessions/701/team-attendance-photos/feed`, () =>
      HttpResponse.json({ code: 'TEAM_PHOTO_NOT_ELIGIBLE' }, { status: 403 }),
    ),
    http.get(`${apiBaseUrl}/api/generations/28/team-attendance-photos`, async () => {
      await galleryPending;

      return HttpResponse.json({ code: 'TEAM_PHOTO_NOT_ELIGIBLE' }, { status: 403 });
    }),
  );
  await act(() =>
    queryClient.invalidateQueries({ queryKey: read1QueryKey({ path: { sessionId: 701 } }) }),
  );
  await waitFor(() =>
    expect(screen.queryByRole('dialog', { name: '이미지 전체보기' })).not.toBeInTheDocument(),
  );
  expect(screen.queryByRole('button', { name: /웹 1팀.*(사진|전체)/ })).not.toBeInTheDocument();
  const feed = within(await waitForTopHeading('팀 세션 인증'));
  await user.click(feed.getByRole('button', { name: '뒤로가기' }));
  await waitFor(() => expect(window.location.pathname).toBe('/team-attendance/proofs'));
  expect(screen.queryByRole('link', { name: /웹 1팀/ })).not.toBeInTheDocument();
  releaseGallery?.();
  expect(await screen.findByRole('alert')).toHaveTextContent('팀 세션 인증을 볼 권한이 없어요');
  server.use(...createTeamAttendanceGalleryHandlers(apiBaseUrl, 'https://assets.test'));
  await user.click(screen.getByRole('button', { name: '다시 시도' }));
  expect(await screen.findByRole('link', { name: /웹 1팀/ })).toBeVisible();
}, 20000);

it.each([
  ['/api/generations/28/team-attendance-photos', 'TEAM_PHOTO_NOT_ELIGIBLE'],
  ['/api/sessions/current-week/team-attendance-photos', 'TEAM_PHOTO_PROGRESS_NOT_ELIGIBLE'],
] as const)(
  '인증 첫 조회가 403이면 다시 시도해 복구한다: %s',
  async (path, code) => {
    const user = userEvent.setup();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-07T05:00:00Z'));
    server.use(
      ...createTeamAttendanceGalleryHandlers(apiBaseUrl, 'https://assets.test'),
      http.get(`${apiBaseUrl}/api/sessions/current-week`, () =>
        HttpResponse.json({
          ...currentWeekFixture,
          session: {
            ...currentWeekFixture.session,
            sessionId: 701,
            type: 'TEAM',
            attendanceStatus: 'NOT_ELIGIBLE',
          },
        }),
      ),
    );
    server.use(
      http.get(`${apiBaseUrl}${path}`, () => HttpResponse.json({ code }, { status: 403 })),
    );
    window.history.replaceState({}, '', '/team-attendance/proofs');
    renderStack();
    await waitForTopHeading('팀 세션 인증');
    expect(await screen.findByRole('alert', {}, { timeout: 10000 })).toHaveTextContent(
      '팀 세션 인증을 볼 권한이 없어요',
    );
    expect(screen.queryByRole('link', { name: /웹 1팀/ })).not.toBeInTheDocument();
    server.use(...createTeamAttendanceGalleryHandlers(apiBaseUrl, 'https://assets.test'));
    await user.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(await screen.findByRole('link', { name: /웹 1팀/ })).toBeVisible();
  },
  20000,
);

it('인증 현황 재조회가 403이면 사진을 숨기고 다시 시도해 복구한다', async () => {
  const user = userEvent.setup();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-07T05:00:00Z'));
  server.use(
    ...createTeamAttendanceGalleryHandlers(apiBaseUrl, 'https://assets.test'),
    http.get(`${apiBaseUrl}/api/sessions/current-week`, () =>
      HttpResponse.json({
        ...currentWeekFixture,
        session: {
          ...currentWeekFixture.session,
          sessionId: 701,
          type: 'TEAM',
          attendanceStatus: 'NOT_ELIGIBLE',
        },
      }),
    ),
  );
  window.history.replaceState({}, '', '/team-attendance/proofs');
  const { queryClient } = renderStack();
  await waitForTopHeading('팀 세션 인증');
  expect(
    await screen.findByRole('progressbar', { name: '팀 인증 진행률' }, { timeout: 10000 }),
  ).toBeVisible();
  server.use(
    http.get(`${apiBaseUrl}/api/sessions/current-week/team-attendance-photos`, () =>
      HttpResponse.json({ code: 'TEAM_PHOTO_PROGRESS_NOT_ELIGIBLE' }, { status: 403 }),
    ),
  );
  await act(() => queryClient.invalidateQueries({ queryKey: find7QueryKey() }));
  await waitFor(() =>
    expect(screen.queryByRole('link', { name: /웹 1팀/ })).not.toBeInTheDocument(),
  );
  expect(screen.getByRole('alert')).toHaveTextContent('팀 세션 인증을 볼 권한이 없어요');
  server.use(...createTeamAttendanceGalleryHandlers(apiBaseUrl, 'https://assets.test'));
  await user.click(screen.getByRole('button', { name: '다시 시도' }));
  expect(await screen.findByRole('link', { name: /웹 1팀/ })).toBeVisible();
}, 20000);

it('인증 목록 재조회가 403이면 사진을 숨기고 다시 시도해 복구한다', async () => {
  const user = userEvent.setup();
  server.use(...createTeamAttendanceGalleryHandlers(apiBaseUrl, 'https://assets.test'));
  window.history.replaceState({}, '', '/team-attendance/proofs');
  const { queryClient } = renderStack();
  const gallery = within(await waitForTopHeading('팀 세션 인증'));
  expect(await gallery.findByRole('link', { name: /웹 1팀/ })).toBeVisible();
  server.use(
    http.get(`${apiBaseUrl}/api/generations/28/team-attendance-photos`, () =>
      HttpResponse.json({ code: 'TEAM_PHOTO_NOT_ELIGIBLE' }, { status: 403 }),
    ),
  );
  await act(() =>
    queryClient.invalidateQueries({
      queryKey: find8QueryKey({ path: { generationId: 28 } }),
    }),
  );
  await waitFor(() =>
    expect(screen.queryByRole('link', { name: /웹 1팀/ })).not.toBeInTheDocument(),
  );
  expect(screen.getByRole('alert')).toHaveTextContent('팀 세션 인증을 볼 권한이 없어요');
  server.use(...createTeamAttendanceGalleryHandlers(apiBaseUrl, 'https://assets.test'));
  await user.click(screen.getByRole('button', { name: '다시 시도' }));
  expect(await screen.findByRole('link', { name: /웹 1팀/ })).toBeVisible();
}, 20000);

it('정적 모드에서는 모아보기 직접 링크에서 사진을 요청하지 않는다', async () => {
  vi.stubEnv('VITE_STATIC_CONTENT', 'true');
  const request = vi.fn<() => void>();
  server.use(
    ...[
      '/api/sessions/:sessionId/team-attendance-photos/feed',
      '/api/sessions/current-week/team-attendance-photos',
      '/api/generations/:generationId/team-attendance-photos',
    ].map((path) =>
      http.get(`${apiBaseUrl}${path}`, () => {
        request();

        return HttpResponse.error();
      }),
    ),
  );
  window.history.replaceState({}, '', '/team-attendance/proofs/701?photoId=101');
  renderStack();
  await waitForTopHeading('페이지를 찾을 수 없어요');
  expect(request).not.toHaveBeenCalled();
}, 15000);
