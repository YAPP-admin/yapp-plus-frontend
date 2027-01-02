import { configureAnalyticsCapture, type AnalyticsEvent } from '@/shared/lib/analytics/capture';
import type { AuthResult } from '@yapp-plus/app-bridge';
import { QueryClientProvider } from '@tanstack/react-query';
import { createAppQueryClient } from '@/app/providers';
import { NativeAuthSessionProvider, nativeSessionQueryOptions } from '@/features/auth';
import { find3Options, mineQueryKey, type UserProfileResponse } from '@yapp-plus/api/generated';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { apiBaseUrl, server } from '../../../mocks/server';
import {
  createMemberAttendanceHandlers,
  scoreFixture,
} from '../../../mocks/member-attendance-handlers';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MyPage } from './my-page';
import { name as profileName } from './my-page.css';
import { profileFixture } from '@/mocks/member-profile-handlers';

vi.mock('@/app/navigation/activity-link', () => ({
  ActivityLink: ({
    activityName: _activityName,
    activityParams: _activityParams,
    children,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & {
    activityName?: string;
    activityParams?: object;
  }) => (
    <a {...props} href="/my/attendance">
      {children}
    </a>
  ),
}));

const scoreUrl = `${apiBaseUrl}/api/attendance-scores/me`;
const profileUrl = `${apiBaseUrl}/api/users/me`;
beforeEach(() => {
  vi.stubEnv('VITE_API_MOCKING', 'true');

  // happy-dom은 실제 이미지 다운로드를 수행하지 않습니다. 완료는 필요한 테스트에서 전달합니다.
  vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(false);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

function renderPage(native = false, name?: string) {
  const client = createAppQueryClient();
  const capture = vi.fn<(event: AnalyticsEvent) => void>();
  configureAnalyticsCapture(client, capture);

  if (native) {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('YAPPPlusWebView');
    const result = {
      status: 'SIGNED_IN',
      reviewTransition: 'NONE',
      session: {
        userId: 1,
        sessionId: 'test-session',
        tokenVersion: 1,
        accessToken: 'test-token',
        expiresAt: 9999999999,
        name,
      },
    } satisfies AuthResult;
    client.setQueryData(nativeSessionQueryOptions(true).queryKey, result);
  }
  const { container } = render(
    <QueryClientProvider client={client}>
      <NativeAuthSessionProvider>
        <MyPage />
      </NativeAuthSessionProvider>
    </QueryClientProvider>,
  );

  return { client, capture, container };
}

describe('MyPage', () => {
  it('출석 규칙을 열 때마다 한 번만 기록하고 전송 실패에도 열고 닫을 수 있다', async () => {
    const user = userEvent.setup();
    const { capture } = renderPage();
    capture.mockImplementation(() => {
      throw new Error('분석 전송 실패');
    });
    const trigger = await screen.findByRole('button', { name: '출석 규칙 안내' });
    await screen.findByText('92점');
    expect(capture).not.toHaveBeenCalled();
    const opened = { name: 'attendance_rules_viewed', properties: { source: 'my' } };
    await user.click(trigger);
    const dialog = await screen.findByRole('dialog', { name: '출석 규칙' });
    expect(capture.mock.calls).toEqual([[opened]]);
    await user.click(within(dialog).getByRole('button', { name: '확인' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(capture.mock.calls).toEqual([[opened]]);
    await user.click(trigger);
    expect(await screen.findByRole('dialog', { name: '출석 규칙' })).toBeVisible();
    expect(capture.mock.calls).toEqual([[opened], [opened]]);
  });

  it('세션 이름 대신 API 프로필과 소속 정보를 표시한다', async () => {
    renderPage(true, '세션에만 있는 이름');
    expect(await screen.findByText('테스트 회원')).toBeVisible();
    expect(await screen.findByText('92점')).toBeVisible();
    expect(screen.queryByText('세션에만 있는 이름')).not.toBeInTheDocument();
    expect(screen.getByText('활동회원')).toBeVisible();
    expect(screen.getByText('28기')).toBeVisible();
    expect(screen.getByText('Web')).toBeVisible();
    fireEvent.load(screen.getByAltText('프로필'));
    expect(screen.getByRole('img', { name: '프로필' })).toBeVisible();
    expect(screen.getByRole('img', { name: '프로필' })).toHaveAttribute(
      'src',
      '/images/my/profile-web.svg',
    );
  });

  it('프로필에 소속 팀이 있으면 기수와 함께 표시한다', async () => {
    server.use(
      http.get(profileUrl, () =>
        HttpResponse.json({
          ...profileFixture,
          team: { teamId: 4, teamName: 'Web 4팀' },
        }),
      ),
    );
    renderPage(true);
    expect(await screen.findByText('28기 Web 4팀')).toBeVisible();
    expect(screen.getByText('Web')).toBeVisible();
  });

  it('긴 API 이름을 줄바꿈 가능한 프로필 영역에 표시한다', async () => {
    const longName = '긴이름을가진프로필회원긴이름을가진프로필회원';
    server.use(
      http.get(profileUrl, () =>
        HttpResponse.json({
          userId: 1,
          name: longName,
          membershipStatus: 'PLAYER',
          generationId: 28,
          generationNumber: 28,
          position: 'WEB',
          team: null,
        } satisfies UserProfileResponse),
      ),
    );
    renderPage(true);
    const displayName = await screen.findByText(longName);
    expect(displayName).toBeVisible();
    expect(displayName).toHaveClass(profileName);
  });

  it('소속 정보가 없는 프로필도 이름과 출석 현황을 표시한다', async () => {
    server.use(
      http.get(scoreUrl, () =>
        HttpResponse.json({
          ...scoreFixture,
          totalScore: 0,
          attendanceCount: 0,
          lateCount: 0,
          absentCount: 0,
        }),
      ),
      http.get(profileUrl, () =>
        HttpResponse.json({
          userId: 1,
          name: '소속 없는 회원',
          membershipStatus: null,
          generationId: null,
          generationNumber: null,
          position: null,
          team: null,
        } satisfies UserProfileResponse),
      ),
    );
    renderPage(true);
    expect(await screen.findByText('0점')).toBeVisible();
    expect(within(screen.getByLabelText('내 출석 현황')).getAllByText('0')).toHaveLength(3);
    expect(screen.getByText('소속 없는 회원')).toBeVisible();
    expect(screen.getByRole('img', { name: '프로필' })).toHaveAttribute(
      'src',
      '/images/my/user-profile.svg',
    );
    expect(screen.getAllByText('—')).toHaveLength(4);
  });

  it('프로필을 불러오는 동안에도 출석·메뉴·규칙을 유지한다', async () => {
    let finish: (() => void) | undefined;
    const pending = new Promise<void>((resolve) => {
      finish = resolve;
    });
    server.use(
      http.get(profileUrl, async () => {
        await pending;

        return HttpResponse.json({
          userId: 1,
          name: '늦게 도착한 회원',
          membershipStatus: 'PLAYER',
          generationId: 28,
          generationNumber: 28,
          position: 'WEB',
          team: null,
        } satisfies UserProfileResponse);
      }),
    );
    renderPage(true, '세션 이름');
    const loading = await screen.findByRole('region', { name: '프로필 불러오는 중' });
    expect(loading).toHaveAttribute('aria-busy', 'true');
    expect(loading.querySelector('.seed-skeleton')).toBeVisible();
    expect(screen.queryByAltText('프로필')).not.toBeInTheDocument();
    expect(await screen.findByText('92점')).toBeVisible();
    expect(screen.getByRole('link', { name: '출석 내역' })).toBeVisible();
    await userEvent.setup().click(screen.getByRole('button', { name: '출석 규칙 안내' }));
    expect(await screen.findByRole('dialog', { name: '출석 규칙' })).toBeVisible();
    act(() => finish?.());
    await waitFor(() =>
      expect(screen.queryByLabelText('프로필 불러오는 중')).not.toBeInTheDocument(),
    );
    expect(screen.getByRole('dialog', { name: '출석 규칙' })).toBeVisible();
    await userEvent.setup().click(
      within(screen.getByRole('dialog', { name: '출석 규칙' })).getByRole('button', {
        name: '확인',
      }),
    );
    expect(await screen.findByText('늦게 도착한 회원')).toBeVisible();
    expect(screen.getByRole('img', { name: '프로필' })).toHaveAttribute(
      'src',
      '/images/my/profile-web.svg',
    );
  });

  it.each(['ineligible', 'no-generation'])(
    '미대상은 —이고 오류 안내가 없다 (%s)',
    async (state) => {
      server.use(...createMemberAttendanceHandlers(apiBaseUrl, state));
      const { client } = renderPage();
      await waitFor(() =>
        expect(client.getQueryData(mineQueryKey())).toMatchObject({ status: 'unavailable' }),
      );
      await screen.findByText('테스트 회원');
      expect(screen.getAllByText('—')).toHaveLength(5);
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    },
  );

  it('초기 실패에서도 메뉴를 유지하고 키보드 재시도로 복구한다', async () => {
    server.use(...createMemberAttendanceHandlers(apiBaseUrl, 'error'));
    renderPage(true, '테스트 회원');
    expect(await screen.findByRole('alert')).toHaveTextContent('출석 현황을 불러오지 못했어요');
    expect(screen.getByText('테스트 회원')).toBeVisible();
    expect(screen.getByRole('button', { name: '출석 규칙 안내' })).toBeVisible();
    expect(screen.getByRole('link', { name: '출석 내역' })).toBeVisible();
    const retry = screen.getByRole('button', { name: '다시 시도' });
    retry.focus();
    await userEvent.setup().keyboard('{Enter}');
    expect(await screen.findByText('92점')).toBeVisible();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('출석 현황 재조회 실패는 기존 점수를 유지하고 다음 갱신으로 복구한다', async () => {
    const { client } = renderPage();
    expect(await screen.findByText('92점')).toBeVisible();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    server.use(http.get(scoreUrl, () => HttpResponse.json({}, { status: 500 })));
    await act(() => client.invalidateQueries({ queryKey: mineQueryKey() }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByText('92점')).toBeVisible();
    expect(screen.getByRole('button', { name: '출석 규칙 안내' })).toBeVisible();
    server.use(...createMemberAttendanceHandlers(apiBaseUrl));
    await act(() => client.invalidateQueries({ queryKey: mineQueryKey() }));
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    expect(screen.getByText('92점')).toBeVisible();
  });

  it('MSW 없는 일반 브라우저에서는 프로필·출석 요청 없이 로그인 안내를 표시한다', async () => {
    vi.stubEnv('VITE_API_MOCKING', 'false');
    const scoreRequested = vi.fn<() => Response>(() => HttpResponse.json(scoreFixture));
    const profileRequested = vi.fn<() => Response>(() => HttpResponse.json({}));
    server.use(http.get(scoreUrl, scoreRequested), http.get(profileUrl, profileRequested));
    renderPage();
    expect(await screen.findByRole('status')).toHaveTextContent('앱에 로그인한 후');
    expect(scoreRequested).not.toHaveBeenCalled();
    expect(profileRequested).not.toHaveBeenCalled();
    expect(screen.getByRole('img', { name: '프로필' })).toHaveAttribute(
      'src',
      '/images/my/user-profile.svg',
    );
  });

  it.each([
    ['409 응답', () => HttpResponse.json({}, { status: 409 })],
    ['503 응답', () => HttpResponse.json({}, { status: 503 })],
    ['네트워크 오류', () => HttpResponse.error()],
  ])('프로필 %s에도 출석과 메뉴를 유지하고 재시도로 복구한다', async (_label, failure) => {
    server.use(http.get(profileUrl, failure));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    renderPage(true);
    expect(await screen.findByRole('alert')).toHaveTextContent('프로필을 불러오지 못했어요');
    expect(screen.getByText('92점')).toBeVisible();
    expect(screen.getByRole('link', { name: '출석 내역' })).toBeVisible();
    expect(screen.getByRole('button', { name: '출석 규칙 안내' })).toBeVisible();
    server.use(
      http.get(profileUrl, () =>
        HttpResponse.json({
          userId: 1,
          name: '재시도 회원',
          membershipStatus: 'OB',
          generationId: 28,
          generationNumber: 28,
          position: 'IOS',
          team: null,
        } satisfies UserProfileResponse),
      ),
    );
    await userEvent.setup().click(screen.getByRole('button', { name: '프로필 다시 시도' }));
    expect(await screen.findByText('재시도 회원')).toBeVisible();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('프로필 재조회 실패는 기존 프로필과 출석 현황·메뉴를 유지한다', async () => {
    const { client } = renderPage(true);
    expect(await screen.findByText('테스트 회원')).toBeVisible();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    server.use(http.get(profileUrl, () => HttpResponse.json({}, { status: 500 })));
    await act(() => client.invalidateQueries({ queryKey: find3Options().queryKey }));

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByText('테스트 회원')).toBeVisible();
    expect(screen.getByText('92점')).toBeVisible();
    expect(screen.getByRole('link', { name: '출석 내역' })).toBeVisible();
  });

  it('출석 내역 메뉴 링크를 렌더링한다', async () => {
    renderPage();
    const menuNav = within(await screen.findByRole('navigation', { name: '마이페이지 메뉴' }));
    const attendanceLink = menuNav.getByRole('link', { name: /출석 내역/ });
    expect(attendanceLink).toHaveAttribute('href', '/my/attendance');
  });

  it('이용문의를 카카오톡 채널 홈으로 연결한다', async () => {
    renderPage();
    const menuNav = within(await screen.findByRole('navigation', { name: '마이페이지 메뉴' }));
    const inquiryLink = menuNav.getByRole('link', { name: '이용문의' });

    expect(inquiryLink).toHaveAttribute('href', 'https://pf.kakao.com/_aGxofd');
    expect(inquiryLink).toHaveAttribute('target', '_blank');
    expect(inquiryLink).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('WebView에서는 이용문의를 현재 창으로 연다', async () => {
    renderPage(true);
    const menuNav = within(await screen.findByRole('navigation', { name: '마이페이지 메뉴' }));
    const inquiryLink = menuNav.getByRole('link', { name: '이용문의' });

    expect(inquiryLink).toHaveAttribute('href', 'https://pf.kakao.com/_aGxofd');
    expect(inquiryLink).toHaveAttribute('target', '_self');
    expect(inquiryLink).not.toHaveAttribute('rel');
  });

  it('출석 현황 카드의 ? 버튼을 누르면 SEED 출석 규칙 다이얼로그가 열리고 확인 버튼으로 닫힌다', async () => {
    const { container } = renderPage();
    const questionBtn = await screen.findByRole('button', { name: '출석 규칙 안내' });
    expect(screen.queryByRole('heading', { name: '출석 규칙' })).not.toBeInTheDocument();

    questionBtn.click();

    const heading = await screen.findByRole('heading', { name: '출석 규칙' });
    expect(heading).toBeInTheDocument();

    const dialog = screen.getByRole('dialog', { name: '출석 규칙' });

    // 페이지 레이아웃에 가려지지 않도록 페이지 밖에 렌더링합니다.
    expect(container).not.toContainElement(dialog);
    expect(within(dialog).getByText('1시간 지각/조퇴')).toBeInTheDocument();
    expect(within(dialog).getByText('-4점')).toBeInTheDocument();
    expect(within(dialog).getByText('결석')).toBeInTheDocument();
    expect(within(dialog).getByText('-12점')).toBeInTheDocument();
    expect(within(dialog).getByText(/총 40점 미만의 회원은/)).toBeInTheDocument();

    const confirmBtn = within(dialog).getByRole('button', { name: '확인' });
    confirmBtn.click();

    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: '출석 규칙' })).not.toBeInTheDocument();
    });
  });
});

// Query의 캐시 유무와 두 독립 경계의 복구를 실제 요청으로 검증합니다.
it.each([
  ['프로필', false],
  ['프로필', true],
  ['출석 현황', false],
  ['출석 현황', true],
] as const)(
  '%s 재조회와 초기 오류 재시도는 캐시 유무에 맞는 대기를 표시한다 (cache=%s)',
  async (area, cached) => {
    const profile = area === '프로필';
    const url = profile ? profileUrl : scoreUrl;
    const oldText = profile ? '테스트 회원' : '92점';

    if (!cached) {
      server.use(http.get(url, () => HttpResponse.json({}, { status: 500 })));
    }
    const { client } = renderPage(true);

    if (cached) {
      await screen.findByText(oldText);
      server.use(http.get(url, () => HttpResponse.json({}, { status: 500 })));
      await act(() =>
        client.invalidateQueries({
          queryKey: profile ? find3Options().queryKey : mineQueryKey(),
        }),
      );
    }

    if (!cached) {
      await screen.findByRole('alert');
    }
    expect(screen.queryByRole('alert') !== null).toBe(!cached);
    let resolveRequest: (() => void) | undefined;
    const pending = new Promise<void>((resolve) => {
      resolveRequest = resolve;
    });
    server.use(
      http.get(url, async () => {
        await pending;

        return HttpResponse.json(profile ? profileFixture : scoreFixture);
      }),
    );

    if (cached) {
      void client.invalidateQueries({
        queryKey: profile ? find3Options().queryKey : mineQueryKey(),
      });
    } else {
      await userEvent
        .setup()
        .click(screen.getByRole('button', { name: profile ? '프로필 다시 시도' : '다시 시도' }));
    }
    const content = cached
      ? await screen.findByText(oldText)
      : await screen.findByRole('region', { name: `${area} 불러오는 중` });
    expect(content).toBeVisible();
    expect(screen.queryByText(oldText) !== null).toBe(cached);
    const loading = screen.queryByRole('region', { name: `${area} 불러오는 중` });
    expect(loading !== null).toBe(!cached);
    expect(loading?.querySelector('.seed-skeleton') != null).toBe(!cached);
    expect(screen.getByRole('link', { name: '출석 내역' })).toBeVisible();
    await act(async () => {
      resolveRequest?.();
      await pending;
    });
    await waitFor(() => {
      const state = client.getQueryState(profile ? find3Options().queryKey : mineQueryKey());
      expect(state?.status).toBe('success');
      expect(state?.fetchStatus).toBe('idle');
    });
    expect(await screen.findByText(oldText)).toBeVisible();
    expect(screen.queryByLabelText(`${area} 불러오는 중`)).not.toBeInTheDocument();
  },
);

it('운영 마이페이지에도 뒤풀이 정산 메뉴를 표시한다', async () => {
  vi.stubEnv('DEV', false);
  renderPage(true);
  expect(await screen.findByRole('link', { name: '뒤풀이 정산' })).toBeVisible();
});
