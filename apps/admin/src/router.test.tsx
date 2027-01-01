/** 관리자 공통 셸, 인증, 메뉴 표시와 오류 복구 경로를 검증합니다. */
import { renderRoute, waitForAdminWorkspace } from './router-test';
import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/react-query';
import { HttpResponse, http } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { apiBaseUrl, server } from './mocks/server';
import { clearAdminAccessToken } from './features/login';

describe('관리자 라우팅', () => {
  it.each([
    ['/sessions', '세션 관리', '세션 목록'],
    ['/dining', '뒤풀이 관리', '뒤풀이 관리'],
    ['/dining/new', '뒤풀이 관리', '뒤풀이 만들기'],
    ['/dining/9001/edit', '뒤풀이 관리', '뒤풀이 수정'],
    ['/dining/ot-afterparty', '뒤풀이 관리', '뒤풀이 상세'],
    ['/attendance', '출석부', '출석부'],
    ['/members', '회원 목록', '회원 관리'],
    ['/notices', '공지 목록', '공지 목록'],
    ['/notices/notice-123', '공지 목록', '공지 상세'],
    ['/attendance/session-1', '출석부', '세션별 출석부'],
    ['/attendance/scores', '출석 총점', '출석 총점'],
    ['/members/import', '회원 관리', '명단 업로드'],
    ['/notices/new', '공지 목록', '공지 작성'],
    ['/notices/notice-123/edit', '공지 목록', '공지 수정'],
    ['/notifications', '알림 발송 내역', '알림 발송 내역'],
  ])('%s에서 현재 위치와 하나의 활성 관리 메뉴를 표시한다', async (path, label, currentPage) => {
    await renderRoute(path);

    const location = await screen.findByRole('navigation', { name: '현재 위치' });

    expect(within(location).getByText(currentPage)).toBeVisible();

    const menu = screen.getByRole('navigation', { name: '주요 메뉴' });
    const activeLinks = [...menu.querySelectorAll('[aria-current]')];

    expect(activeLinks).toHaveLength(1);
    expect(activeLinks[0]).toHaveTextContent(label);
    expect(screen.queryByRole('button', { name: '로그아웃' })).not.toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: '기수 선택' })).toBeVisible();
  });

  it('대시보드 경로는 세션 관리로 이동하고 대시보드 메뉴를 표시하지 않는다', async () => {
    await renderRoute('/');

    expect(await screen.findByRole('heading', { name: '세션 관리', level: 1 })).toBeVisible();
    expect(screen.queryByRole('heading', { name: '대시보드', level: 1 })).not.toBeInTheDocument();
    expect(
      within(screen.getByRole('navigation', { name: '주요 메뉴' })).queryByRole('link', {
        name: '대시보드',
      }),
    ).not.toBeInTheDocument();
  });

  it('로그인에 직접 접근하면 관리자 셸 없이 로그인 폼을 표시한다', async () => {
    await renderRoute('/login');

    expect(await screen.findByRole('heading', { name: 'YAPP Admin' })).toBeVisible();
    const username = screen.getByRole('textbox', { name: '아이디' });
    expect(username).toBeVisible();
    expect(username).toHaveAttribute('autocomplete', 'username');
    expect(screen.getByLabelText('비밀번호')).toHaveAttribute('type', 'password');
    expect(screen.getByLabelText('비밀번호')).toHaveAttribute('autocomplete', 'current-password');
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: '회원가입' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'YAPP+ Admin' })).not.toBeInTheDocument();
  });

  it('access token이 없으면 기수 API를 호출하지 않고 로그인으로 이동한다', async () => {
    clearAdminAccessToken();
    let generationRequestCount = 0;
    server.use(
      http.get(`${apiBaseUrl}/api/admin/generations`, () => {
        generationRequestCount += 1;

        return HttpResponse.json({ generations: [] });
      }),
    );

    const router = await renderRoute('/sessions');

    expect(await screen.findByRole('heading', { name: 'YAPP Admin' })).toBeVisible();
    expect(router.state.location.pathname).toBe('/login');
    expect(generationRequestCount).toBe(0);
  });

  it('기수 조회 오류에서 로그아웃 버튼으로 로그인 화면에 이동한다', async () => {
    const user = userEvent.setup();
    server.use(
      http.get(`${apiBaseUrl}/api/admin/generations`, () =>
        HttpResponse.json({ code: 'STAFF_AUTHENTICATION_FAILED' }, { status: 401 }),
      ),
    );
    const router = await renderRoute('/sessions');
    const button = await screen.findByRole('button', { name: '로그아웃하고 다시 로그인' });
    const clear = vi.spyOn(QueryClient.prototype, 'clear');
    expect(screen.getByText('관리자 기수 정보를 불러오지 못했습니다.')).toBeVisible();
    expect(router.state.location.pathname).toBe('/sessions');
    await user.click(button);
    expect(await screen.findByRole('heading', { name: 'YAPP Admin' })).toBeVisible();
    expect(localStorage.getItem('yapp-plus-admin.access-token.v1')).toBeNull();
    expect(clear).toHaveBeenCalledOnce();
    clear.mockRestore();
  });

  it('공지 조회 오류에서도 로그아웃 버튼을 제공한다', async () => {
    server.use(
      http.get(`${apiBaseUrl}/api/admin/generations/:generationId/posts/:postId`, () =>
        HttpResponse.json({}, { status: 401 }),
      ),
    );
    const router = await renderRoute('/notices/101');
    expect(await screen.findByText('공지 정보를 불러오지 못했습니다.')).toBeVisible();
    expect(screen.getByRole('button', { name: '로그아웃하고 다시 로그인' })).toBeVisible();
    expect(router.state.location.pathname).toBe('/notices/101');
  });

  it('업로드 명단 조회 오류에서 로그아웃 버튼을 표시한다', async () => {
    server.use(
      http.get(`${apiBaseUrl}/api/admin/generations/:generationId/roster-entries`, () =>
        HttpResponse.json({}, { status: 401 }),
      ),
    );
    const router = await renderRoute('/members/roster');
    expect(await screen.findByText('업로드 명단을 불러오지 못했어요.')).toBeVisible();
    expect(screen.getByRole('button', { name: '로그아웃하고 다시 로그인' })).toBeVisible();
    expect(router.state.location.pathname).toBe('/members/roster');
  });

  it('조회 오류에서 로그아웃한 뒤 로그인하면 어드민 홈으로 이동한다', async () => {
    const user = userEvent.setup();
    let generationRequests = 0;
    server.use(
      http.get(`${apiBaseUrl}/api/admin/generations`, () => {
        generationRequests += 1;

        return generationRequests === 1
          ? HttpResponse.json({}, { status: 401 })
          : HttpResponse.json({
              generations: [{ generationId: 33, generationNumber: 33, generationName: '33기' }],
            });
      }),
    );
    const router = await renderRoute('/notices');
    await user.click(await screen.findByRole('button', { name: '로그아웃하고 다시 로그인' }));
    await user.type(await screen.findByRole('textbox', { name: '아이디' }), 'test');
    await user.type(screen.getByLabelText('비밀번호'), 'test');
    await user.click(screen.getByRole('button', { name: '로그인' }));
    expect(await screen.findByRole('heading', { name: '세션 관리', level: 1 })).toBeVisible();
    expect(router.state.location.pathname).toBe('/sessions');
  });

  it('토큰 삭제에 실패하면 오류 화면에서 재시도한다', async () => {
    const user = userEvent.setup();
    server.use(
      http.get(`${apiBaseUrl}/api/admin/generations`, () => HttpResponse.json({}, { status: 401 })),
    );
    const router = await renderRoute('/sessions');
    const button = await screen.findByRole('button', { name: '로그아웃하고 다시 로그인' });
    const remove = vi.spyOn(localStorage, 'removeItem').mockImplementation(() => {
      throw new Error('storage unavailable');
    });

    try {
      await user.click(button);
      expect(await screen.findByText('로그아웃하지 못했어요. 다시 시도해 주세요.')).toBeVisible();
      expect(router.state.location.pathname).toBe('/sessions');
    } finally {
      remove.mockRestore();
    }
    await user.click(button);
    expect(await screen.findByRole('heading', { name: 'YAPP Admin' })).toBeVisible();
  });

  it('기수 API의 일반 오류는 다시 시도로 관리자 작업 영역을 복구한다', async () => {
    const user = userEvent.setup();
    let generationRequestCount = 0;
    server.use(
      http.get(`${apiBaseUrl}/api/admin/generations`, () => {
        generationRequestCount += 1;

        if (generationRequestCount === 1) {
          return HttpResponse.json({ code: 'INTERNAL_SERVER_ERROR' }, { status: 500 });
        }

        return HttpResponse.json({
          generations: [{ generationId: 33, generationNumber: 33, generationName: '33기' }],
        });
      }),
    );

    await renderRoute('/sessions');

    const retryButton = await screen.findByRole('button', { name: '다시 시도' });
    await user.click(retryButton);

    expect(await waitForAdminWorkspace()).toBeVisible();
    expect(generationRequestCount).toBe(2);
  });

  it.each([
    '/missing',
    '/login/missing',
    '/sessions/not-yet-available',
    '/attendance/session-1/missing',
    '/attendance/scores/missing',
    '/notices/notice-1/missing',
    '/notices/new/missing',
    '/notifications/missing',
    '/notices/notice-123/edit/missing',
  ])('%s 직접 접근에 404와 복귀 링크를 제공한다', async (path) => {
    const router = await renderRoute(path);

    expect(
      await screen.findByRole('heading', { name: '페이지를 찾을 수 없어요', level: 1 }),
    ).toBeVisible();

    expect(router.state.location.pathname).toBe(path);
    expect(screen.getByRole('link', { name: '대시보드로 이동' })).toHaveAttribute('href', '/');
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: '아이디' })).not.toBeInTheDocument();
  });

  it('404의 복귀 링크를 키보드로 실행하면 세션 관리로 이동한다', async () => {
    const user = userEvent.setup();
    const router = await renderRoute('/missing');
    const link = await screen.findByRole('link', { name: '대시보드로 이동' });

    await user.tab();

    expect(link).toHaveFocus();

    await user.keyboard('{Enter}');

    expect(await screen.findByRole('heading', { name: '세션 관리', level: 1 })).toBeVisible();
    expect(router.state.location.pathname).toBe('/sessions');
    expect(
      screen.queryByRole('heading', { name: '페이지를 찾을 수 없어요' }),
    ).not.toBeInTheDocument();
  });

  it('클라이언트 이동으로 로그인에 진입하면 대시보드 메뉴가 사라진다', async () => {
    const router = await renderRoute('/');

    await act(async () => router.navigate({ to: '/login' }));

    expect(await screen.findByRole('heading', { name: 'YAPP Admin' })).toBeVisible();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });
});
