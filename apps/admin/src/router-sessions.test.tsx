/** 세션·출석부 목록과 상세 탐색 및 관리 작업을 실제 라우터에서 검증합니다. */
import { renderRoute, waitForAdminWorkspace } from './router-test';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, http } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { apiBaseUrl, server } from './mocks/server';

describe('세션 목록 탐색', () => {
  it.each([
    ['/sessions', '전체'],
    ['/sessions?type=offline', '정규 세션'],
    ['/sessions?type=team', '팀 세션'],
    ['/sessions?type=%5B%22team%22%5D', '전체'],
    ['/sessions?part=web', '전체'],
    ['/sessions?type=offline&part=web', '정규 세션'],
  ])('%s에 직접 접근하면 %s를 선택한다', async (path, label) => {
    await renderRoute(path);

    expect(await screen.findByRole('radio', { name: label })).toBeChecked();
    expect(screen.getByRole('link', { name: '세션 관리' })).toHaveAttribute('aria-current', 'page');
    expect(screen.queryByRole('link', { name: '대시보드' })).not.toBeInTheDocument();
  });

  it('필터 변경을 history에 추가하고 기본값은 URL에서 생략한다', async () => {
    const user = userEvent.setup();
    const router = await renderRoute('/sessions?part=web');

    await user.click(await screen.findByRole('radio', { name: '정규 세션' }));

    await waitFor(() => expect(router.state.location.searchStr).toBe('?type=regular'));

    await user.click(screen.getByRole('radio', { name: '팀 세션' }));

    await waitFor(() => expect(router.state.location.searchStr).toBe('?type=team'));

    act(() => router.history.back());

    await waitFor(() => expect(screen.getByRole('radio', { name: '정규 세션' })).toBeChecked());

    act(() => router.history.forward());

    await waitFor(() => expect(screen.getByRole('radio', { name: '팀 세션' })).toBeChecked());

    await user.click(screen.getByRole('radio', { name: '전체' }));

    await waitFor(() => expect(router.state.location.href).toBe('/sessions'));
  });

  it('YAPP+ Admin 이동 시 필터를 전달하지 않고 세션 재진입도 기본값을 사용한다', async () => {
    const user = userEvent.setup();
    const router = await renderRoute('/sessions?type=team');

    await user.click(await screen.findByRole('link', { name: 'YAPP+ Admin' }));

    await waitFor(() => expect(router.state.location.href).toBe('/sessions'));

    expect(await screen.findByRole('radio', { name: '전체' })).toBeChecked();
    expect(screen.queryByRole('heading', { name: '대시보드' })).not.toBeInTheDocument();
  });

  it('메뉴에서 키보드로 세션 페이지에 진입하고 유형 필터를 선택한다', async () => {
    const user = userEvent.setup();
    await renderRoute('/');
    await waitForAdminWorkspace();

    await user.tab();
    await user.tab();
    await user.tab();

    expect(screen.getByRole('link', { name: '세션 관리' })).toHaveFocus();

    await user.keyboard('{Enter}');
    const filter = await screen.findByRole('radio', { name: '전체' });

    const addSession = screen.getByRole('button', { name: '세션 추가' });

    for (let index = 0; index < 20 && document.activeElement !== addSession; index += 1) {
      await user.tab();
    }
    expect(addSession).toHaveFocus();

    await user.tab();
    expect(filter).toHaveFocus();

    await user.keyboard('{ArrowRight}');

    await waitFor(() => expect(screen.getByRole('radio', { name: '정규 세션' })).toBeChecked());
  });
});

describe('출석 화면 탐색', () => {
  it.each([
    ['/attendance', '출석부', '모든 세션'],
    ['/attendance?part=common', '출석부', '전체 직군 대상'],
    ['/attendance?part=unknown', '출석부', '모든 세션'],
    ['/attendance/session-1?part=web', '세션별 출석부', 'Web'],
    ['/attendance/session-1?part=common', '세션별 출석부', '모든 직군'],
    ['/attendance/session-1?part=%5B%22web%22%5D', '세션별 출석부', '모든 직군'],
    ['/attendance/scores?part=ios', '출석 총점', 'iOS'],
    ['/attendance/scores?part=common', '출석 총점', '모든 직군'],
    ['/attendance/scores?part=true', '출석 총점', '모든 직군'],
  ])('%s의 제목과 필터를 복원한다', async (path, heading, part) => {
    await renderRoute(path);

    expect(await screen.findByRole('heading', { name: heading, level: 1 })).toBeVisible();
    expect(screen.getByRole('combobox', { name: '직군' })).toHaveTextContent(part);

    const menu = within(screen.getByRole('navigation', { name: '주요 메뉴' }));

    expect(menu.getByRole('link', { name: '세션 관리' })).not.toHaveAttribute('aria-current');

    const activeMenu = heading === '출석 총점' ? '출석 총점' : '출석부';

    expect(menu.getByRole('link', { name: activeMenu })).toHaveAttribute('aria-current');
    expect(
      menu.getByRole('link', {
        name: activeMenu === '출석부' ? '출석 총점' : '출석부',
      }),
    ).not.toHaveAttribute('aria-current');
  });

  it('scores는 세션 ID로 처리하지 않고 총점 경로를 우선한다', async () => {
    const router = await renderRoute('/attendance/scores');

    expect(await screen.findByRole('heading', { name: '출석 총점' })).toBeVisible();
    expect(
      router.state.matches.some((match) => match.routeId === '/_dashboard/attendance/$sessionId'),
    ).toBe(false);

    expect(screen.queryByText(/세션 ID:/)).not.toBeInTheDocument();
  });

  it.each(['/attendance', '/attendance/session-1', '/attendance/scores'])(
    '%s에서 필터를 history로 복원하고 기본값은 생략한다',
    async (path) => {
      const user = userEvent.setup();
      const router = await renderRoute(path);
      const filter = await screen.findByRole('combobox', { name: '직군' });

      await user.click(filter);
      await user.click(await screen.findByRole('option', { name: 'Web' }));

      await waitFor(() => expect(router.state.location.searchStr).toBe('?part=web'));

      await user.click(filter);
      await user.click(await screen.findByRole('option', { name: 'iOS' }));

      await waitFor(() => expect(router.state.location.searchStr).toBe('?part=ios'));

      act(() => router.history.back());

      await waitFor(() => expect(filter).toHaveTextContent('Web'));

      act(() => router.history.forward());

      await waitFor(() => expect(filter).toHaveTextContent('iOS'));

      await user.click(filter);
      await user.click(
        await screen.findByRole('option', {
          name: path === '/attendance' ? '모든 세션' : '모든 직군',
        }),
      );

      await waitFor(() => expect(router.state.location.searchStr).toBe(''));
    },
  );

  it('세션별 출석부의 이름 검색은 URL을 교체하고 초기화하면 기본 조건으로 돌아간다', async () => {
    const user = userEvent.setup();
    const router = await renderRoute('/attendance/session-1?part=web');
    const historyLength = router.history.length;

    await user.type(await screen.findByRole('searchbox', { name: '이름 검색' }), '민수');

    await waitFor(() => expect(router.state.location.search).toEqual({ part: 'web', q: '민수' }));
    expect(router.history.length).toBe(historyLength);

    await user.click(screen.getByRole('button', { name: '검색 조건 초기화' }));

    await waitFor(() => expect(router.state.location.searchStr).toBe(''));
    expect(screen.getByRole('searchbox', { name: '이름 검색' })).toHaveValue('');
    expect(screen.queryByRole('button', { name: '검색 조건 초기화' })).not.toBeInTheDocument();
  });

  it('typed 세션 탐색과 목록 복귀는 선택 경로를 사용하고 필터를 초기화한다', async () => {
    const user = userEvent.setup();
    const router = await renderRoute('/attendance?part=common');

    await act(async () =>
      router.navigate({
        to: '/attendance/$sessionId',
        params: { sessionId: 'session-123' },
        search: { part: 'web' },
      }),
    );

    expect(await screen.findByText('세션 ID: session-123')).toBeVisible();
    expect(router.state.location.href).toBe('/attendance/session-123?part=web');

    const backLink = screen.getByRole('link', { name: '세션 목록으로 돌아가기' });

    expect(backLink).toHaveAttribute('href', '/attendance');

    for (let index = 0; index < 40 && document.activeElement !== backLink; index += 1) {
      await user.tab();
    }
    expect(backLink).toHaveFocus();

    await user.keyboard('{Enter}');

    await waitFor(() => expect(router.state.location.href).toBe('/attendance'));
    expect(screen.getByRole('combobox', { name: '직군' })).toHaveTextContent(/모든 세션/);

    act(() => router.history.back());

    expect(await screen.findByText('세션 ID: session-123')).toBeVisible();
    expect(screen.getByRole('combobox', { name: '직군' })).toHaveTextContent('Web');
  });

  it('각 메뉴는 자신의 기본 경로로 이동하고 이전 필터를 전달하지 않는다', async () => {
    const user = userEvent.setup();
    const router = await renderRoute('/sessions?part=common');

    await user.click(await screen.findByRole('link', { name: '출석부' }));

    await waitFor(() => expect(router.state.location.href).toBe('/attendance'));

    await user.click(screen.getByRole('combobox', { name: '직군' }));
    await user.click(await screen.findByRole('option', { name: '전체 직군 대상' }));
    await user.click(screen.getByRole('link', { name: '출석 총점' }));

    await waitFor(() => expect(router.state.location.href).toBe('/attendance/scores'));
    expect(screen.getByRole('combobox', { name: '직군' })).toHaveTextContent(/모든 직군/);

    await user.click(screen.getByRole('combobox', { name: '직군' }));
    await user.click(await screen.findByRole('option', { name: 'Web' }));
    await user.click(screen.getByRole('link', { name: '세션 관리' }));

    await waitFor(() => expect(router.state.location.href).toBe('/sessions'));
    expect(screen.getByRole('radio', { name: '전체' })).toBeChecked();
  });
});

describe('세션 관리 목록', () => {
  it('MSW 세션을 최신순으로 표시하고 유형별 개수를 갱신한다', async () => {
    vi.stubEnv('SSR', false);
    const user = userEvent.setup();
    await renderRoute('/sessions');

    const list = await screen.findByRole('list', { name: '세션 목록' });
    const cards = within(list).getAllByRole('heading');

    expect(cards).toHaveLength(2);
    expect(cards[0]).toHaveAccessibleName('팀 세션');
    expect(cards[1]).toHaveAccessibleName('정규 세션');
    expect(screen.getByRole('status')).toHaveTextContent('전체 2개');
    expect(screen.queryByText('개발용 정규 세션')).not.toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: '정규 세션' }));

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('정규 세션 1개'));
    expect(within(list).getByRole('heading', { name: '정규 세션' })).toBeVisible();
    expect(within(list).queryByRole('heading', { name: '팀 세션' })).not.toBeInTheDocument();
  });

  it('카드 본문을 눌러도 세션 관리 화면과 필터를 유지한다', async () => {
    vi.stubEnv('SSR', false);
    const user = userEvent.setup();
    const router = await renderRoute('/sessions?type=team');
    const title = await screen.findByRole('heading', { name: '팀 세션' });

    await user.click(title);

    expect(router.state.location.href).toBe('/sessions?type=team');
    expect(screen.getByRole('status')).toHaveTextContent('팀 세션 1개');
    expect(screen.getByRole('radio', { name: '팀 세션' })).toBeChecked();
    expect(within(screen.getByRole('article')).queryByRole('link')).not.toBeInTheDocument();
  });

  it('실제 라우트에서 추가 진입과 수정·삭제 API를 연결한다', async () => {
    vi.stubEnv('SSR', false);
    let updateRequestCount = 0;
    let deleteRequestCount = 0;
    server.use(
      http.put(`${apiBaseUrl}/api/admin/generations/:generationId/sessions/:sessionId`, () => {
        updateRequestCount += 1;

        return new HttpResponse(null, { status: 204 });
      }),
      http.delete(`${apiBaseUrl}/api/admin/generations/:generationId/sessions/:sessionId`, () => {
        deleteRequestCount += 1;

        return new HttpResponse(null, { status: 204 });
      }),
    );

    const user = userEvent.setup();
    await renderRoute('/sessions');
    await screen.findByRole('list', { name: '세션 목록' });

    await user.click(screen.getByRole('button', { name: '세션 추가' }));
    const createDialog = within(await screen.findByRole('dialog', { name: '세션 추가' }));
    await user.click(createDialog.getByRole('button', { name: '취소' }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: '세션 추가' })).not.toBeInTheDocument(),
    );

    await user.click(screen.getByRole('button', { name: '팀 세션 관리' }));
    let menu = within(await screen.findByRole('menu', { name: '팀 세션 관리' }));
    await user.click(menu.getByRole('menuitem', { name: '정보' }));
    const editDialog = within(await screen.findByRole('dialog', { name: '세션 수정' }));
    expect(editDialog.getByRole('radio', { name: '팀 세션' })).toBeChecked();
    await user.click(editDialog.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(updateRequestCount).toBe(1));
    expect(await screen.findByText('세션을 수정했습니다.')).toBeVisible();

    await user.click(screen.getByRole('button', { name: '팀 세션 관리' }));
    menu = within(await screen.findByRole('menu', { name: '팀 세션 관리' }));
    await user.click(menu.getByRole('menuitem', { name: '삭제' }));
    const deleteDialog = within(
      await screen.findByRole('alertdialog', { name: '세션을 삭제할까요?' }),
    );
    await user.click(deleteDialog.getByRole('button', { name: '삭제' }));

    await waitFor(() => expect(deleteRequestCount).toBe(1));
    expect(await screen.findByText('세션을 삭제했습니다.')).toBeVisible();
  });
});
