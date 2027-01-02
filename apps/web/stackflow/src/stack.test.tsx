/** 앱 시작과 인증, 탭 전환 및 기본 탐색을 실제 Stackflow 화면에서 검증합니다. */
import { holdResponse } from '@/shared/testing/hold-response';
import {
  renderStack,
  waitForTopHeading,
  isVisible,
  signedIn,
  stackMocks,
} from './stack-test-utils';
import { useReducedMotion } from 'motion/react';
import { seedPlugin } from '@seed-design/stackflow';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Suspense } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { apiBaseUrl, server } from '@/mocks/server';
import type { AnalyticsEvent } from '@/shared/lib/analytics/capture';
import { http, HttpResponse } from 'msw';
import { memberNoticeDetailFixture } from '@/mocks/member-notice-handlers';
import { createStackflowApp, stackflowConfig } from './stack';
import type { AuthResult } from '@yapp-plus/app-bridge';

const { extraInteraction, startupBridge } = stackMocks;

function renderStartupStack(result: AuthResult) {
  startupBridge.native = true;
  startupBridge.getSession.mockResolvedValue(result);
  vi.stubGlobal('ReactNativeWebView', {});

  return renderStack({ native: true });
}

it.each(['/login', '/signup/status'])(
  '자동 인증 리다이렉트 뒤에는 홈 준비만 보낸다 (%s)',
  async (path) => {
    window.history.replaceState({}, '', path);
    renderStartupStack(signedIn);
    await waitFor(
      () =>
        expect(startupBridge.reportReady).toHaveBeenCalledExactlyOnceWith({
          documentId: 'first',
          screen: 'home',
        }),
      { timeout: 8000 },
    );
    expect(startupBridge.reportIssue).not.toHaveBeenCalled();
  },
);

it('정상 로그아웃으로 로그인 화면에 도착하면 로그인 준비만 보낸다', async () => {
  renderStartupStack({ status: 'SIGNED_OUT' });
  await screen.findByRole('button', { name: '구글로 계속하기' }, { timeout: 8000 });
  await waitFor(
    () =>
      expect(startupBridge.reportReady).toHaveBeenCalledExactlyOnceWith({
        documentId: 'first',
        screen: 'login',
      }),
    { timeout: 8000 },
  );
});

it('브리지 저장소 조회에 실패해도 로그인 화면이 열린다', async () => {
  window.history.replaceState({}, '', '/login');
  startupBridge.throwStore = true;
  renderStartupStack({ status: 'SIGNED_OUT' });

  expect(await screen.findByRole('button', { name: '구글로 계속하기' })).toBeEnabled();
  expect(startupBridge.listeners.size).toBe(0);
  expect(startupBridge.reportReady).not.toHaveBeenCalled();
});

it('늦은 문서 ID를 받기 전에 수동 로그인을 취소해도 준비를 집계하지 않는다', async () => {
  const user = userEvent.setup();
  window.history.replaceState({}, '', '/login');
  startupBridge.documentId = null;
  let cancelSignIn!: (result: AuthResult) => void;
  startupBridge.signIn.mockReturnValueOnce(
    new Promise((resolve) => {
      cancelSignIn = resolve;
    }),
  );
  renderStartupStack({ status: 'SIGNED_OUT' });
  const button = await screen.findByRole('button', { name: '구글로 계속하기' });
  await user.click(button);
  await waitFor(() => expect(button).toBeDisabled());
  act(() => {
    cancelSignIn({ status: 'CANCELLED' });
  });
  await waitFor(() => expect(button).toBeEnabled());

  act(() => {
    startupBridge.documentId = 'first';

    for (const listener of startupBridge.listeners) {
      listener();
    }
  });
  expect(startupBridge.reportIssue).toHaveBeenCalledExactlyOnceWith({
    documentId: 'first',
    stage: 'auth',
    outcome: 'excluded',
  });
  expect(startupBridge.reportReady).not.toHaveBeenCalled();
});

it.each(['push', 'other-tab'])(
  '최초 목적지를 벗어나면 다시 홈을 열어도 집계하지 않는다 (%s)',
  async (destination) => {
    const user = userEvent.setup();

    if (destination === 'push') {
      startupBridge.notificationOpen = { eventId: 'test-open', destination: { type: 'ALERTS' } };
    } else {
      window.history.replaceState({}, '', '/schedule');
    }
    renderStartupStack(signedIn);
    await waitFor(
      () =>
        expect(startupBridge.reportIssue).toHaveBeenCalledWith(
          expect.objectContaining({ documentId: 'first', outcome: 'excluded' }),
        ),
      { timeout: 8000 },
    );

    if (destination === 'other-tab') {
      await user.click(await screen.findByRole('tab', { name: '홈' }));
    }
    await screen.findByRole('region', { name: '이번 주 세션' }, { timeout: 8000 });
    expect(startupBridge.reportReady).not.toHaveBeenCalled();
  },
);

// 첫 로딩 시 개발 전용 모임 화면이 결정되므로 개발 미리보기 사례와 파일을 분리합니다.
it('프로덕션 회원은 커뮤니티 탭과 기존 직접 진입 주소를 사용할 수 있다', async () => {
  vi.stubEnv('DEV', false);
  vi.stubEnv('VITE_API_MOCKING', 'false');
  window.history.replaceState({}, '', '/dining');
  renderStack({ native: true });
  await waitForTopHeading('커뮤니티');
  expect(screen.getByRole('tablist', { name: '주요 메뉴' })).toBeVisible();
  await waitFor(() => expect(window.location.pathname).toBe('/dining'));
  expect(screen.getByRole('tab', { name: '커뮤니티' })).toBeVisible();
  expect(screen.getByRole('tab', { name: '홈' })).toBeVisible();
});

// history를 복원할 때 Portal이 만들어진 다음 프레임에 사진 번호가 표시됩니다.
async function findNoticeImageViewer() {
  const dialog = await screen.findByRole('dialog', { name: '이미지 전체보기' });
  await waitFor(() => expect(within(dialog).getByText('1 / 2')).toBeVisible());

  return dialog;
}

describe('Stackflow FSD 화면 연결', () => {
  it('운영 하단 탭의 키보드 선택은 URL·포커스·query를 동기화하고 history를 늘리지 않는다', async () => {
    vi.stubEnv('DEV', false);
    window.history.replaceState({}, '', '/notices?category=ASSIGNMENT');
    const user = userEvent.setup();
    renderStack({ native: true });
    await waitForTopHeading('게시판');
    const navigation = within(screen.getByRole('tablist', { name: '주요 메뉴' }));
    const historyLength = window.history.length;
    act(() => navigation.getByRole('tab', { name: '게시판' }).focus());

    for (const [key, label, path] of [
      ['ArrowRight', '커뮤니티', '/dining'],
      ['ArrowRight', 'MY', '/my'],
      ['Home', '홈', '/'],
      ['End', 'MY', '/my'],
      ['ArrowLeft', '커뮤니티', '/dining'],
      ['ArrowLeft', '게시판', '/notices'],
    ] as const) {
      await user.keyboard(`{${key}}`);
      await waitFor(() => expect(window.location.pathname).toBe(path));
      const selected = navigation.getByRole('tab', { selected: true });
      expect(selected).toHaveTextContent(label);
      expect(selected).toHaveFocus();
      const panel = screen.getByRole('tabpanel', { name: label });
      expect(panel).toBeVisible();
      expect(selected).toHaveAttribute('aria-controls', panel.id);
    }

    expect(window.location.search).toBe('?category=ASSIGNMENT');
    const notices = screen.getByRole('tabpanel', { name: '게시판' });
    expect(await within(notices).findByRole('tab', { name: '과제' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await user.keyboard('{Enter}');
    expect(window.history.length).toBe(historyLength);
    expect(window.location.pathname).toBe('/notices');
  }, 15000);

  it('이전 Tabs를 종료한 뒤에도 현재 화면의 탭과 URL을 변경한다', async () => {
    const user = userEvent.setup();
    const { actions } = renderStack({ reducedMotion: false });
    await waitForTopHeading('홈');
    await act(() => actions.replace('Login', {}, { animate: false }));
    await waitForTopHeading(/당신의 작은 아이디어가/);
    await act(() => actions.replace('Tabs', { initialTab: 'home' }, { animate: false }));
    const currentScreen = within(await waitForTopHeading('홈'));
    const historyLength = window.history.length;

    for (const [label, path, title] of [
      ['일정', '/schedule', '일정'],
      ['게시판', '/notices', '게시판'],
      ['MY', '/my', '마이페이지'],
      ['홈', '/', '홈'],
    ]) {
      await user.click(currentScreen.getByRole('tab', { name: label }));
      await waitFor(() => expect(window.location.pathname).toBe(path));
      await waitFor(() => expect(document.title).toBe(`${title} | YAPP+`));
      expect(currentScreen.getByRole('tab', { name: label })).toHaveAttribute(
        'aria-current',
        'page',
      );
    }
    expect(window.history.length).toBe(historyLength);
  }, 15000);

  it('iOS 탐색은 seedPlugin 외에 전역 인터랙션 컨트롤러를 추가하지 않는다', async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('iPhone');
    window.history.replaceState({}, '', '/alerts?empty=true');
    renderStack({ reducedMotion: false });

    expect(await waitForTopHeading('알림')).toBeTruthy();
    expect(seedPlugin).toHaveBeenCalledTimes(1);
    expect(extraInteraction.render).not.toHaveBeenCalled();
  }, 15000);

  it('web에서는 화면별 prop을 생략해도 swipe edge를 렌더링하지 않는다', async () => {
    window.history.replaceState({}, '', '/alerts?empty=true');
    renderStack({ reducedMotion: false });

    expect(await waitForTopHeading('알림')).toBeTruthy();
    expect(await screen.findByText('새 공지가 올라왔어요. 게시판을 확인해 주세요.')).toBeVisible();
    expect(screen.queryByText('아직 알림이 없어요')).not.toBeInTheDocument();
    expect(document.querySelector('[data-part="edge"]')).not.toBeInTheDocument();
  }, 15000);

  it('탭 전환은 history를 늘리지 않고 실행 중인 탭 상태를 보존한다', async () => {
    const user = userEvent.setup();
    window.history.replaceState({}, '', '/?attendance=attended');
    renderStack();

    const homeScreen = within(await waitForTopHeading('홈'));
    await user.click(homeScreen.getByRole('button', { name: '팀 세션 화면으로 전환' }));
    const historyLength = window.history.length;

    await user.click(screen.getByRole('tab', { name: /^일정$/ }));
    await waitFor(() => expect(window.location.pathname).toBe('/schedule'));
    expect(await waitForTopHeading('일정')).toBeTruthy();

    await user.click(screen.getByRole('tab', { name: /^홈$/ }));
    await waitFor(() => expect(window.location.pathname).toBe('/'));
    const restoredHome = within(await waitForTopHeading('홈'));
    expect(restoredHome.getByRole('heading', { name: '이번 주는 팀 세션이에요' })).toBeVisible();
    expect(window.history.length).toBe(historyLength);
  }, 15000);

  it('공지 목록에서 상세로 이동하고 browser back으로 필터 상태를 복원한다', async () => {
    const user = userEvent.setup();
    renderStack({ reducedMotion: false });

    const homeScreen = within(await waitForTopHeading('홈'));
    await user.click(homeScreen.getByRole('tab', { name: /^게시판$/ }));
    await waitFor(() => expect(window.location.pathname).toBe('/notices'));
    const noticesScreen = within(await waitForTopHeading('게시판'));
    await user.click(await noticesScreen.findByRole('tab', { name: '과제' }));
    await waitFor(() => expect(window.location.search).toBe('?category=ASSIGNMENT'));

    // 이전 목록에도 같은 링크가 있으므로 새 필터가 적용된 뒤에 클릭합니다.
    await noticesScreen.findByRole('tab', { name: '과제', selected: true });
    await user.click(
      await noticesScreen.findByRole('link', { name: /과제 공지: 사용자 테스트 결과 제출/ }),
    );

    await waitFor(() => expect(window.location.pathname).toBe('/notices/2'));
    expect(await waitForTopHeading('사용자 테스트 결과 제출')).toBeTruthy();
    window.history.back();

    const restored = within(await waitForTopHeading('게시판'));
    expect(restored.getByRole('tab', { name: '과제' })).toHaveAttribute('aria-selected', 'true');
    await waitFor(() => expect(window.location.search).toBe('?category=ASSIGNMENT'));
    window.history.forward();
    expect(await waitForTopHeading('사용자 테스트 결과 제출')).toBeTruthy();
  }, 15000);

  it('공지 사진 이동은 이력을 늘리지 않고 browser back은 전체보기만 닫는다', async () => {
    const user = userEvent.setup();
    vi.mocked(useReducedMotion).mockReturnValue(false);

    // 공유 레이아웃의 복귀가 완료되도록 DOM 환경에 실제 표시 영역을 제공합니다.
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: HTMLElement) {
        return this.closest('[role="dialog"]')
          ? new DOMRect(0, 0, 400, 400)
          : new DOMRect(20, 300, 120, 150);
      },
    );
    const first = memberNoticeDetailFixture.images[0];

    if (!first) {
      throw new Error('첨부 이미지 fixture가 필요합니다.');
    }
    server.use(
      http.get(`${apiBaseUrl}/api/posts/2`, () =>
        HttpResponse.json({
          ...memberNoticeDetailFixture,
          images: [first, { ...first, imageKey: 'second-photo', filename: '두 번째 사진.png' }],
        }),
      ),
    );
    window.history.replaceState({}, '', '/notices/2');
    renderStack();
    const detail = within(await waitForTopHeading('사용자 테스트 결과 제출'));
    const trigger = detail.getByRole('button', { name: `${first.filename} 전체보기` });
    const before = window.history.length;
    await user.click(trigger);
    const viewer = await screen.findByRole('dialog', { name: '이미지 전체보기' });
    await waitFor(() => expect(window.history.length).toBe(before + 1));
    await user.click(within(viewer).getByRole('button', { name: '다음 사진' }));
    expect(within(viewer).getByText('2 / 2')).toBeVisible();
    expect(window.history.length).toBe(before + 1);
    expect(window.location.pathname).toBe('/notices/2');
    window.history.back();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(await waitForTopHeading('사용자 테스트 결과 제출')).toBeTruthy();
    await user.click(trigger);
    await user.click(await screen.findByRole('button', { name: '전체보기 뒤로가기' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await user.click(detail.getByRole('button', { name: '뒤로가기' }));
    expect(await waitForTopHeading('게시판')).toBeTruthy();
  }, 15000);

  it('공지 본문 사진은 browser forward와 화면 재생성 뒤에도 복원된다', async () => {
    const user = userEvent.setup();
    server.use(
      http.get(`${apiBaseUrl}/api/posts/2`, () =>
        HttpResponse.json({
          ...memberNoticeDetailFixture,
          contentMarkdown: '![본문 사진](https://images.example.com/body.png)',
        }),
      ),
    );
    window.history.replaceState({}, '', '/notices/2');
    const rendered = renderStack();
    const detail = within(await waitForTopHeading('사용자 테스트 결과 제출'));
    await user.click(detail.getByRole('button', { name: '본문 사진 전체보기' }));
    await findNoticeImageViewer();
    window.history.back();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    window.history.forward();
    await findNoticeImageViewer();

    rendered.unmount();
    renderStack();
    const remounted = await findNoticeImageViewer();
    await user.click(within(remounted).getByRole('button', { name: '전체보기 뒤로가기' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  }, 15000);

  it('Home 위에 Alerts를 push하고 뒤로가면 Home을 복원한다', async () => {
    const user = userEvent.setup();
    renderStack();

    await waitForTopHeading('홈');
    expect(document.title).toBe('홈 | YAPP+');
    expect(document.head.querySelectorAll('title')).toHaveLength(1);
    await user.click(screen.getByRole('link', { name: '알림' }));
    await waitFor(() => expect(window.location.pathname).toBe('/alerts'));
    expect(await waitForTopHeading('알림')).toBeTruthy();
    expect(document.title).toBe('알림 | YAPP+');
    expect(document.head.querySelectorAll('title')).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: '뒤로가기' }));
    expect(await waitForTopHeading('홈')).toBeTruthy();
    await waitFor(() => expect(document.title).toBe('홈 | YAPP+'));
    expect(document.head.querySelectorAll('title')).toHaveLength(1);
  });

  it('Alerts에서 돌아오면 Home의 조회 조건과 URL query를 복원한다', async () => {
    const user = userEvent.setup();
    window.history.replaceState({}, '', '/?session=team&attendance=attended');
    renderStack();

    const homeScreen = within(await waitForTopHeading('홈'));
    expect(homeScreen.getByRole('heading', { name: '이번 주는 팀 세션이에요' })).toBeVisible();
    expect(homeScreen.getAllByText('출석').some(isVisible)).toBe(true);

    await user.click(homeScreen.getByRole('link', { name: '알림' }));
    expect(await waitForTopHeading('알림')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: '뒤로가기' }));

    const restoredHome = within(await waitForTopHeading('홈'));
    expect(restoredHome.getByRole('heading', { name: '이번 주는 팀 세션이에요' })).toBeVisible();
    await waitFor(() => {
      expect(`${window.location.pathname}${window.location.search}`).toBe(
        '/?session=team&attendance=attended',
      );
    });
  });

  it('인앱 알림 전송이 실패해도 공지 상세로 이동한다', async () => {
    const user = userEvent.setup();
    const opened: AnalyticsEvent[] = [];
    window.history.replaceState({}, '', '/alerts');
    renderStack({
      capture(event) {
        if (event.name === 'notification_opened') {
          opened.push(event);

          throw new Error('분석 전송 실패');
        }
      },
    });
    const alerts = within(await waitForTopHeading('알림'));
    const link = await alerts.findByRole('link', { name: /공지 알림: 새 공지가 올라왔어요/ });
    expect(opened).toEqual([]);
    await user.click(link);
    await waitFor(() => expect(window.location.pathname).toBe('/notices/2'));
    expect(await waitForTopHeading('사용자 테스트 결과 제출')).toBeTruthy();
    expect(opened).toEqual([
      {
        name: 'notification_opened',
        properties: { channel: 'in_app', notification_id: '3', notification_type: 'POST' },
      },
    ]);
  });

  it('Alerts에서 다른 탭으로 이동하면 Alerts를 pop하고 탭을 replace한다', async () => {
    const user = userEvent.setup();
    window.history.replaceState({}, '', '/alerts');
    renderStack();

    const alertsScreen = within(await waitForTopHeading('알림'));
    await user.click(alertsScreen.getByRole('link', { name: /^게시판$/ }));
    await waitFor(() => expect(window.location.pathname).toBe('/notices'));
    expect(await waitForTopHeading('게시판')).toBeTruthy();
  });

  it('알 수 없는 surface와 존재하지 않는 공지 ID는 실제 오류 화면을 표시한다', async () => {
    window.history.replaceState({}, '', '/unknown-surface');
    const notFoundRendered = renderStack();
    expect(await waitForTopHeading('페이지를 찾을 수 없어요')).toBeTruthy();
    notFoundRendered.unmount();

    window.history.replaceState({}, '', '/notices/missing');
    const rendered = renderStack();
    expect(await waitForTopHeading('앗, 오류가 발생했어요!')).toBeTruthy();
    expect(screen.getByText('잠시 후 다시 시도해 주세요.')).toBeInTheDocument();
    rendered.unmount();
  });

  it('공지 상세 조회 중 스켈레톤과 뒤로가기를 제공한다', async () => {
    const user = userEvent.setup();
    const detail = holdResponse();
    server.use(
      http.get(`${apiBaseUrl}/api/posts/2`, async () => {
        await detail.ready;

        return HttpResponse.json(memberNoticeDetailFixture);
      }),
    );
    window.history.replaceState({}, '', '/notices/2');
    renderStack();

    try {
      expect(
        await screen.findByRole('region', { name: '공지 상세를 불러오고 있어요' }),
      ).toHaveAttribute('aria-busy', 'true');
      await user.click(screen.getByRole('button', { name: '뒤로가기' }));
      expect(await waitForTopHeading('게시판')).toBeTruthy();
    } finally {
      detail.release();
    }
  });

  it('Structured Activity의 오류 재시도가 Query 오류를 초기화하고 상세를 복구한다', async () => {
    const user = userEvent.setup();
    server.use(
      http.get(`${apiBaseUrl}/api/posts/2`, () => new HttpResponse(null, { status: 500 })),
    );
    window.history.replaceState({}, '', '/notices/2');
    renderStack();
    await screen.findByRole('heading', { name: '앗, 오류가 발생했어요!' });

    server.use(
      http.get(`${apiBaseUrl}/api/posts/2`, () => HttpResponse.json(memberNoticeDetailFixture)),
    );
    await user.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(await waitForTopHeading('사용자 테스트 결과 제출')).toBeTruthy();
    expect(
      screen.queryByRole('region', { name: '공지 상세를 불러오고 있어요' }),
    ).not.toBeInTheDocument();
  });

  it('공지 상세 URL 직접 진입은 Notices를 fallback stack에 복원한다', async () => {
    const user = userEvent.setup();
    window.history.replaceState({}, '', '/notices/1');
    const detailRendered = renderStack();

    const detailScreen = within(await waitForTopHeading('6주차 세션 안내'));
    await user.click(detailScreen.getByRole('button', { name: '뒤로가기' }));
    expect(await waitForTopHeading('게시판')).toBeTruthy();
    detailRendered.unmount();
  });

  it('출석 내역 직접 진입과 기존 mode query는 MY 복귀를 유지한다', async () => {
    const user = userEvent.setup();
    window.history.replaceState({}, '', '/my/attendance?mode=none');
    const rendered = renderStack();
    const attendance = within(await waitForTopHeading('출석 내역'));
    await user.click(attendance.getByRole('button', { name: '뒤로가기' }));
    expect(await screen.findByText('마이페이지')).toBeVisible();
    await waitFor(() => expect(window.location.pathname.replace(/\/+$/, '')).toBe('/my'));
    rendered.unmount();
  });

  it('출석 규칙 직접 진입은 Attendance를 fallback stack에 복원한다', async () => {
    const user = userEvent.setup();
    window.history.replaceState({}, '', '/my/attendance/rules');
    renderStack();

    const rulesScreen = within(await waitForTopHeading('출석 규칙'));
    await user.click(rulesScreen.getByRole('button', { name: '뒤로가기' }));
    await waitFor(() =>
      expect(window.location.pathname.replace(/\/+$/, '')).toBe('/my/attendance'),
    );
    expect(await waitForTopHeading('출석 내역')).toBeTruthy();
  });

  it('선택 사진 없는 팀 사진 직접 진입은 내용을 만들지 않는다', async () => {
    window.history.replaceState({}, '', '/team-attendance/upload?sessionId=1');
    renderStack();

    expect(await waitForTopHeading('페이지를 찾을 수 없어요')).toBeTruthy();
    expect(screen.queryByRole('button', { name: '인증 사진 제출하기' })).not.toBeInTheDocument();
  });

  it('가입 상태에 직접 진입한 뒤 뒤로가면 로그인 화면으로 돌아간다', async () => {
    const user = userEvent.setup();
    window.history.replaceState({}, '', '/signup/status');
    renderStack();

    const statusScreen = within(await waitForTopHeading('운영진 승인을 기다리고 있어요...'));
    await user.click(statusScreen.getByRole('button', { name: '뒤로가기' }));
    await user.click(await screen.findByRole('button', { name: '로그인으로 돌아가기' }));
    await waitFor(() => expect(window.location.pathname.replace(/\/+$/, '')).toBe('/login'));

    const loginScreen = within(await waitForTopHeading(/당신의 작은 아이디어가/));
    await user.click(loginScreen.getByRole('button', { name: '애플로 계속하기' }));
    const dialog = await screen.findByRole('alertdialog', { name: '앗, 오류가 발생했어요!' });
    expect(within(dialog).getByText(/YAPP\+ 앱에서 이용할 수 있어요/)).toBeInTheDocument();
  });

  it('완료·개발 경로와 reduced motion 셸을 실제 화면에 연결한다', async () => {
    const user = userEvent.setup();
    window.history.replaceState({}, '', '/signup/complete');
    const rendered = renderStack();
    const completeScreen = within(await waitForTopHeading('회원가입을 완료했어요!'));
    const start = completeScreen.getByRole('link', { name: '시작하기' });
    expect(start).toHaveAttribute('href', '/');
    expect(completeScreen.getByRole('main').querySelector('svg')).toHaveAttribute(
      'aria-hidden',
      'true',
    );
    await user.click(start);
    expect(await waitForTopHeading('홈')).toBeTruthy();
    rendered.unmount();

    window.history.replaceState({}, '', '/dev/routes');
    const devRendered = renderStack();
    expect(await waitForTopHeading('개발용 화면 목록')).toBeTruthy();
    expect(screen.getByRole('link', { name: '가입 완료' })).toBeVisible();
    devRendered.unmount();

    window.history.replaceState({}, '', '/');
    const { Stack } = createStackflowApp({ reducedMotion: true });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={queryClient}>
        <Suspense fallback={<div>로딩 중…</div>}>
          <Stack initialContext={{ platform: 'ios', reducedMotion: true }} />
        </Suspense>
      </QueryClientProvider>,
    );
    expect(await waitForTopHeading('홈')).toBeTruthy();
    expect(document.querySelector('[data-reduced-motion="true"]')).toBeInTheDocument();
  }, 15000);

  it('일정 직접 진입과 탭 복귀에서 실제 조회 목록을 유지한다', async () => {
    vi.stubEnv('VITE_API_MOCKING', 'true');
    window.history.replaceState({}, '', '/schedule');
    const user = userEvent.setup();
    renderStack();
    const schedule = within(await waitForTopHeading('일정'));
    expect(await schedule.findByRole('list', { name: '세션 일정 목록' })).toBeVisible();
    const titles = schedule.getAllByRole('article').map((article) => article.textContent);
    await user.click(screen.getByRole('tab', { name: /^홈$/ }));
    await waitForTopHeading('홈');
    await user.click(screen.getByRole('tab', { name: /^일정$/ }));
    const restored = within(await waitForTopHeading('일정'));
    expect(restored.getAllByRole('article').map((article) => article.textContent)).toEqual(titles);
    expect(window.location.pathname).toBe('/schedule');
  });

  it('가입 단계 뒤로가기는 이름 입력을 보존하고 이름 단계에서만 로그인으로 돌아간다', async () => {
    window.history.replaceState({}, '', '/signup');
    const user = userEvent.setup();
    renderStack();
    const signup = within(await waitForTopHeading('이름을 입력해 주세요'));
    const name = signup.getByRole('textbox', { name: '이름을 입력해 주세요' });
    await user.type(name, '김야뿌');
    await user.click(signup.getByRole('button', { name: '다음' }));

    const phoneScreen = within(await waitForTopHeading('휴대폰 번호를 입력해 주세요'));
    const phone = phoneScreen.getByRole('textbox', { name: '휴대폰 번호를 입력해 주세요' });
    expect(phone).toHaveFocus();
    await user.click(screen.getByRole('button', { name: '뒤로가기' }));

    const restoredName = await screen.findByRole('textbox', { name: '이름을 입력해 주세요' });
    expect(restoredName).toHaveValue('김야뿌');
    await user.click(screen.getByRole('button', { name: '뒤로가기' }));
    await waitFor(() => expect(window.location.pathname).toBe('/login'));
  }, 15000);

  it('브라우저 뒤로가기도 가입 phone step에서 이름 step으로 돌아간다', async () => {
    window.history.replaceState({}, '', '/signup');
    const user = userEvent.setup();
    renderStack();
    const signup = within(await waitForTopHeading('이름을 입력해 주세요'));
    await user.type(signup.getByRole('textbox', { name: '이름을 입력해 주세요' }), '김야뿌');
    await user.click(signup.getByRole('button', { name: '다음' }));
    await screen.findByRole('textbox', { name: '휴대폰 번호를 입력해 주세요' });

    window.history.back();

    expect(await screen.findByRole('textbox', { name: '이름을 입력해 주세요' })).toHaveValue(
      '김야뿌',
    );
  }, 15000);

  it('전체 Stackflow Activity route를 등록한다', () => {
    expect(stackflowConfig.activities.map((activity) => activity.name)).toEqual([
      'Tabs',
      'AttendanceCode',
      'AttendanceReport',
      'TeamAttendanceGuide',
      'Alerts',
      'NoticeDetail',
      'Attendance',
      'AttendanceRules',
      'AttendanceComplete',
      'Settings',
      'TeamAttendanceGallery',
      'TeamAttendanceFeed',
      'TeamAttendanceUpload',
      'TeamAttendanceError',
      'Login',
      'LoginError',
      'Error',
      'Signup',
      'SignupStatus',
      'SignupComplete',
      'SignupUnregistered',
      'DevRoutes',
      'FlashCreate',
      'FlashDetail',
      'StudyDetail',
      'StudyCertCompose',
      'StudyCertDetail',
      'StudyCertEdit',
      'MoimPreview',
      'StudyDetailPreview',
      'StudyCertComposePreview',
      'StudyCertDetailPreview',
      'StudyCertEditPreview',
      'SettlementEdit',
      'SettlementStatus',
      'SettlementSend',
      'SettlementList',
      'HomeDiningPreview',
      'DiningSettlementPreview',
      'DiningList',
      'SettlementCreate',
      'DiningDetail',
      'DiningAttendance',
      'NotFound',
    ]);
  });
});
