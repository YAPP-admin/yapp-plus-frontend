/** 공지와 알림의 목록·상세·작성 경로, 미저장 이탈과 모달 복귀를 검증합니다. */
import { renderRoute, waitForAdminWorkspace, noticeDetailResponse } from './router-test';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createBrowserHistory } from '@tanstack/react-router';
import { HttpResponse, http } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import type { AdminPostDetailResponse } from '@yapp-plus/api/generated';
import { apiBaseUrl, server } from './mocks/server';

describe('공지 목록 URL 상태', () => {
  it.each([
    ['/notices', '전체'],
    ['/notices?category=all', '전체'],
    ['/notices?category=session', '세션'],
    ['/notices?category=submission', '과제'],
    ['/notices?category=operation', '기타'],
    ['/notices?category=%5B%22session%22%5D', '전체'],
  ])('%s에 직접 접근하면 %s를 선택한다', async (path, category) => {
    await renderRoute(path);

    expect(await screen.findByRole('radio', { name: category })).toBeChecked();
    expect(screen.getByRole('heading', { name: '공지 목록', level: 1 })).toBeVisible();
    expect(screen.getByRole('link', { name: '공지 목록' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: '회원 목록' })).not.toHaveAttribute('aria-current');
  });

  it('종류 변경을 history에 추가하고 복원하며 기본값은 URL에서 생략한다', async () => {
    const user = userEvent.setup();
    const router = await renderRoute('/notices');
    await screen.findByRole('radio', { name: '전체' });

    await user.click(await screen.findByRole('radio', { name: '세션' }));

    await waitFor(() => expect(router.state.location.href).toBe('/notices?category=session'));

    await user.click(await screen.findByRole('radio', { name: '과제' }));

    await waitFor(() => expect(router.state.location.href).toBe('/notices?category=submission'));

    act(() => router.history.back());

    await waitFor(() => expect(screen.getByRole('radio', { name: '세션' })).toBeChecked());

    act(() => router.history.forward());

    await waitFor(() => expect(screen.getByRole('radio', { name: '과제' })).toBeChecked());

    await user.click(await screen.findByRole('radio', { name: '전체' }));

    await waitFor(() => expect(router.state.location.href).toBe('/notices'));
  });

  it('다른 메뉴로 이동하면 종류를 전달하지 않고 공지 재진입은 기본값을 사용한다', async () => {
    const user = userEvent.setup();
    const router = await renderRoute('/notices?category=operation');

    await user.click(await screen.findByRole('link', { name: '회원 목록' }));

    await waitFor(() => expect(router.state.location.href).toBe('/members'));

    await user.click(screen.getByRole('link', { name: '공지 목록' }));

    expect(await screen.findByRole('radio', { name: '전체' })).toBeChecked();
    expect(router.state.location.href).toBe('/notices');
  });

  it('키보드로 공지 메뉴에 진입하고 종류 필터에 접근한다', async () => {
    const user = userEvent.setup();
    await renderRoute('/');
    await waitForAdminWorkspace();

    const targetLink = screen.getByRole('link', { name: '공지 목록' });

    for (let index = 0; index < 20 && document.activeElement !== targetLink; index += 1) {
      await user.tab();
    }
    expect(targetLink).toHaveFocus();

    await user.keyboard('{Enter}');
    const filter = await screen.findByRole('radio', { name: '전체' });

    await user.tab();

    expect(screen.getByRole('link', { name: '알림 발송 내역' })).toHaveFocus();

    await user.tab();

    expect(screen.getByRole('link', { name: '공지 작성' })).toHaveFocus();

    await user.tab();

    expect(filter).toHaveFocus();
  });
});

describe('공지 상세 탐색', () => {
  it.each([
    ['', '읽음 현황'],
    ['?tab=readers', '읽음 현황'],
    ['?tab=%5B%22questions%22%5D', '읽음 현황'],
  ])('직접 접근 %s에서 탭과 공지 ID를 복원한다', async (query, activeTab) => {
    await renderRoute(`/notices/101${query}`);

    expect(await screen.findByRole('heading', { name: '공지 상세' })).toBeVisible();
    expect(await screen.findByRole('heading', { name: '예시 세션 안내' })).toBeVisible();
    expect(screen.getByRole('link', { name: activeTab })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: '공지 목록' })).toHaveAttribute('aria-current', 'page');
    expect(screen.queryByRole('combobox', { name: '직군' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: '공지 목록' })).not.toBeInTheDocument();
    expect(await screen.findByRole('table')).toBeVisible();
    expect(screen.queryByRole('link', { name: '질문' })).not.toBeInTheDocument();
  });

  it('typed 상세 진입 후 뒤로가기는 목록 필터를 복원하고 명시적 복귀는 초기화한다', async () => {
    const user = userEvent.setup();
    const router = await renderRoute('/notices?category=session');

    await act(async () =>
      router.navigate({
        to: '/notices/$noticeId',
        params: { noticeId: '101' },
        search: { tab: 'readers' },
      }),
    );

    expect(await screen.findByRole('heading', { name: '예시 세션 안내' })).toBeVisible();
    expect(router.state.location.href).toBe('/notices/101');

    act(() => router.history.back());

    expect(await screen.findByRole('radio', { name: '세션' })).toBeChecked();

    act(() => router.history.forward());
    await user.click(await screen.findByRole('link', { name: '공지 목록으로' }));

    expect(await screen.findByRole('radio', { name: '전체' })).toBeChecked();
    expect(router.state.location.href).toBe('/notices');
  });

  it('키보드로 상세 탭을 전환하고 목록에 복귀한다', async () => {
    const user = userEvent.setup();
    await renderRoute('/notices/101');
    await waitForAdminWorkspace();

    screen.getByRole('link', { name: '알림 발송 내역' }).focus();

    await user.tab();

    expect(screen.getByRole('link', { name: '공지 목록으로' })).toHaveFocus();

    await user.tab();

    expect(screen.getByRole('link', { name: '공지 수정' })).toHaveFocus();

    await user.tab();

    expect(screen.getByRole('link', { name: '읽음 현황' })).toHaveFocus();

    await user.tab({ shift: true });
    expect(screen.getByRole('link', { name: '공지 수정' })).toHaveFocus();

    await user.tab({ shift: true });
    expect(screen.getByRole('link', { name: '공지 목록으로' })).toHaveFocus();
    await user.keyboard('{Enter}');

    expect(await screen.findByRole('radio', { name: '전체' })).toBeChecked();
  });

  it('존재하지 않는 공지는 토스트를 알리고 공지 목록으로 이동한다', async () => {
    server.use(
      http.get(`${apiBaseUrl}/api/admin/generations/:generationId/posts/999`, () =>
        HttpResponse.json(
          { code: 'POST_NOT_FOUND', message: '공지 정보를 찾을 수 없습니다.' },
          { status: 404 },
        ),
      ),
    );

    const router = await renderRoute('/notices/999');

    expect(await screen.findByText('존재하지 않는 공지입니다.')).toBeVisible();
    expect(router.state.location.href).toBe('/notices');
  });
});

describe('공지 작성·수정 진입점', () => {
  it('과제 종류를 목록 카드·상세·수정 화면에 동일하게 표시한다', async () => {
    server.use(
      http.get(`${apiBaseUrl}/api/admin/generations/:generationId/posts/102`, () =>
        HttpResponse.json({
          ...noticeDetailResponse,
          postId: 102,
          title: '예시 제출 안내',
          type: 'ASSIGNMENT',
          audience: { type: 'GROUP', target: 'PLAYER', positions: [] },
          assignment: {
            deadlineDate: '2026-11-01',
            daysUntilDeadline: 7,
            submissionLinkText: '과제 제출 폼',
            submissionUrl: 'https://example.com/submit',
          },
        } satisfies AdminPostDetailResponse),
      ),
    );
    const user = userEvent.setup();
    await renderRoute('/notices');

    const card = await screen.findByRole('article', { name: '예시 제출 안내' });
    expect(within(card).getByText('과제')).toBeVisible();
    await user.click(within(card).getByRole('link', { name: '예시 제출 안내' }));
    expect(await screen.findByText('과제', { exact: true })).toBeVisible();
    await user.click(screen.getByRole('link', { name: '공지 수정' }));
    expect(await screen.findByRole('radio', { name: '과제' })).toBeChecked();
    expect(screen.queryByRole('radio', { name: '제출' })).not.toBeInTheDocument();
  });

  it.each([
    {
      label: '활동회원 전체',
      jobs: [],
      positions: ['PM', 'DESIGN', 'ANDROID', 'IOS', 'WEB', 'MOBILE', 'SERVER', 'AI_NATIVE'],
    },
    { label: '개별 직군', jobs: ['Web', 'Mobile'], positions: ['WEB', 'MOBILE'] },
  ])('과제 생성은 필수 입력을 검증하고 $label 제출대상을 전송한다', async ({ jobs, positions }) => {
    const createNotice = vi.fn<(body: unknown) => void>();
    server.use(
      http.post(`${apiBaseUrl}/api/admin/generations/:generationId/posts`, async ({ request }) => {
        createNotice(await request.json());

        return HttpResponse.json({ postId: 104 }, { status: 201 });
      }),
    );
    const user = userEvent.setup();
    await renderRoute('/notices/new');
    await user.type(await screen.findByRole('textbox', { name: '제목' }), '과제 안내');
    await user.click(screen.getByRole('radio', { name: '과제' }));

    for (const job of jobs) {
      await user.click(screen.getByRole('checkbox', { name: job }));
    }
    await user.type(await screen.findByRole('textbox', { name: '공지 내용' }), '과제 본문');

    for (const label of ['마감 날짜', '마감 시각']) {
      await user.click(screen.getByRole('button', { name: `${label}, 선택` }));
      await user.click(
        within(await screen.findByRole('dialog', { name: `${label} 선택` })).getByRole('button', {
          name: '확인',
        }),
      );
    }
    await user.click(screen.getByRole('button', { name: '공지 등록' }));
    expect(await screen.findByText('제출 방법 이름을 입력하세요.')).toBeVisible();
    expect(screen.getByText('제출 주소를 입력하세요.')).toBeVisible();
    expect(createNotice).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText('제출 방법'), '과제 제출 폼');
    await user.type(screen.getByLabelText('제출 주소'), 'https://example.com/submit');
    await user.click(screen.getByRole('button', { name: '공지 등록' }));
    await waitFor(() => expect(createNotice).toHaveBeenCalledOnce());
    const contentMarkdown: unknown = expect.stringContaining('과제 본문');
    const assignment: unknown = expect.objectContaining({
      submissionLinkText: '과제 제출 폼',
      submissionUrl: 'https://example.com/submit',
    });

    expect(createNotice).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'ASSIGNMENT',
        audience: { type: 'POSITION', positions },
        title: '과제 안내',
        contentMarkdown,
        assignment,
      }),
    );
  });

  it.each([
    ['/notices/new', '공지 작성'],
    ['/notices/101/edit', '공지 수정'],
  ])('%s 직접 접근은 독립된 %s 화면을 표시한다', async (path, heading) => {
    const router = await renderRoute(path);

    expect(await screen.findByRole('heading', { name: heading })).toBeVisible();
    expect(screen.getByRole('link', { name: '공지 목록' })).toHaveAttribute('aria-current', 'page');
    expect(await screen.findByRole('radiogroup', { name: '공지 종류' })).toBeVisible();
    expect(screen.queryByRole('navigation', { name: '공지 상세 구분' })).not.toBeInTheDocument();
    expect(
      router.state.matches.some(
        (match) =>
          match.routeId === '/_dashboard/notices/' ||
          match.routeId === '/_dashboard/notices/$noticeId/',
      ),
    ).toBe(false);
  });

  it('작성 진입은 필터를 제거하고 뒤로가기는 복원하며 명시적 복귀는 기본 목록으로 이동한다', async () => {
    const user = userEvent.setup();
    const router = await renderRoute('/notices?category=submission');

    await user.click(await screen.findByRole('link', { name: '공지 작성' }));

    await waitFor(() => expect(router.state.location.href).toBe('/notices/new'));

    act(() => router.history.back());

    await waitFor(() => expect(screen.getByRole('radio', { name: '과제' })).toBeChecked());

    act(() => router.history.forward());
    await user.click(await screen.findByRole('button', { name: '취소' }));

    expect(await screen.findByRole('radio', { name: '과제' })).toBeChecked();
    expect(router.state.location.href).toBe('/notices?category=submission');
  });

  it('수정 진입은 SDK 공지 ID를 유지하고 취소하면 상세로 이동한다', async () => {
    const user = userEvent.setup();
    const router = await renderRoute('/notices/101');

    await user.click(await screen.findByRole('link', { name: '공지 수정' }));

    await waitFor(() => expect(router.state.location.href).toBe('/notices/101/edit'));
    await user.click(await screen.findByRole('button', { name: '취소' }));

    expect(await screen.findByRole('heading', { name: '공지 상세' })).toBeVisible();
    expect(router.state.location.href).toBe('/notices/101');
  });

  it.each([
    ['/notices', '공지 작성', '취소', '공지 목록'],
    ['/notices/101', '공지 수정', '취소', '공지 상세'],
  ])('%s에서 키보드로 진입하고 복귀한다', async (path, entryName, returnName, heading) => {
    const user = userEvent.setup();
    await renderRoute(path);

    (await screen.findByRole('link', { name: entryName })).focus();

    await user.keyboard('{Enter}');
    const returnControl = await screen.findByRole('button', { name: returnName });
    screen.getByRole('link', { name: '알림 발송 내역' }).focus();

    for (let step = 0; step < 40 && document.activeElement !== returnControl; step += 1) {
      await user.tab();
    }

    expect(returnControl).toHaveFocus();

    await user.keyboard('{Enter}');

    expect(await screen.findByRole('heading', { name: heading })).toBeVisible();
  });
});

describe('공지 미저장 이탈', () => {
  it('앱 이동·뒤로가기를 취소하면 초안을 유지하고 확정하면 이전 필터로 돌아간다', async () => {
    const user = userEvent.setup();
    const originalUrl = window.location.href;
    window.history.replaceState(null, '', '/notices?category=submission');
    const history = createBrowserHistory();

    try {
      const router = await renderRoute('/notices?category=submission', history);
      await user.click(await screen.findByRole('link', { name: '공지 작성' }));
      const title = await screen.findByRole('textbox', { name: '제목' });
      await user.type(title, '작성 중인 제목');
      const menuLink = screen.getByRole('link', { name: '알림 발송 내역' });

      await user.click(menuLink);
      await user.click(
        within(await screen.findByRole('alertdialog')).getByRole('button', { name: '계속 작성' }),
      );
      await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
      expect(title).toHaveValue('작성 중인 제목');
      expect(router.state.location.pathname).toBe('/notices/new');
      await waitFor(() => expect(menuLink).toHaveFocus());

      act(() => router.history.back());
      await screen.findByRole('alertdialog');
      await user.keyboard('{Escape}');
      await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
      expect(title).toHaveValue('작성 중인 제목');

      act(() => router.history.back());
      await user.click(
        within(await screen.findByRole('alertdialog')).getByRole('button', { name: '나가기' }),
      );
      await waitFor(() => expect(router.state.location.href).toBe('/notices?category=submission'));
      expect(await screen.findByRole('radio', { name: '과제' })).toBeChecked();

      act(() => router.history.forward());
      expect(await screen.findByRole('textbox', { name: '제목' })).toHaveValue('');
    } finally {
      history.destroy();
      window.history.replaceState(null, '', originalUrl);
    }
  });
  it('수정 화면의 취소는 SDK 상세로 돌아가고 저장된 본문·첨부를 유지한다', async () => {
    const user = userEvent.setup();
    const router = await renderRoute('/notices/101/edit');

    await screen.findByRole('textbox', { name: '제목' });
    await user.click(screen.getByRole('button', { name: '취소' }));

    expect(await screen.findByRole('heading', { name: '공지 상세' })).toBeVisible();
    expect(router.state.location.pathname).toBe('/notices/101');
    expect(await screen.findByRole('img', { name: '세션 안내.PNG' })).toBeVisible();
    expect(screen.getByRole('document', { name: '공지 본문' })).toHaveTextContent(
      '화면 검증용 예시 공지입니다.',
    );
  });
});

describe('알림 발송 내역 탐색', () => {
  it('직접 접근하면 알림 목록과 현재 메뉴를 표시한다', async () => {
    await renderRoute('/notifications');

    expect(await screen.findByRole('heading', { name: '알림 관리' })).toBeVisible();
    expect(screen.getByRole('table', { name: '알림 발송 내역' })).toBeVisible();
    expect(
      await screen.findByText('3차 세미나가 내일 오후 2시에 시작돼요. 장소를 다시 확인해 주세요.'),
    ).toBeVisible();
    expect(screen.getByText('예약')).toBeVisible();
    expect(screen.getAllByText('완료')).toHaveLength(3);
    expect(screen.queryByText('실패')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: '알림 발송 내역' })).toHaveAttribute(
      'aria-current',
      'page',
    );

    expect(screen.getByRole('link', { name: '공지 목록' })).not.toHaveAttribute('aria-current');
    expect(screen.queryByRole('combobox', { name: '직군' })).not.toBeInTheDocument();
  });

  it('메뉴 진입은 이전 쿼리를 제거하고 뒤로가기는 복원한다', async () => {
    const user = userEvent.setup();
    const router = await renderRoute('/notices?category=operation');

    await user.click(await screen.findByRole('link', { name: '알림 발송 내역' }));

    await waitFor(() => expect(router.state.location.href).toBe('/notifications'));

    act(() => router.history.back());

    expect(await screen.findByRole('radio', { name: '기타' })).toBeChecked();

    act(() => router.history.forward());

    expect(await screen.findByRole('heading', { name: '알림 관리' })).toBeVisible();
  });

  it('키보드로 알림 메뉴에 진입한다', async () => {
    const user = userEvent.setup();
    await renderRoute('/');
    await waitForAdminWorkspace();

    const targetLink = screen.getByRole('link', { name: '알림 발송 내역' });

    for (let index = 0; index < 20 && document.activeElement !== targetLink; index += 1) {
      await user.tab();
    }
    expect(targetLink).toHaveFocus();

    await user.keyboard('{Enter}');

    expect(await screen.findByRole('heading', { name: '알림 관리' })).toBeVisible();
  });

  it('알림 보내기 버튼으로 작성 모달을 열고 닫는다', async () => {
    const user = userEvent.setup();
    await renderRoute('/notifications');

    await user.click(await screen.findByRole('button', { name: '알림 보내기' }));

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('알림 보내기');
    expect(dialog.closest('[data-seed-color-mode="dark-only"]')).toBeNull();
    expect(screen.getByRole('button', { name: '보내기' })).toBeVisible();

    await user.click(screen.getByRole('button', { name: '취소' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: '알림 보내기' })).toBeVisible();
  });

  it('키보드로 알림 작성 모달을 닫으면 열기 버튼으로 포커스가 돌아온다', async () => {
    const user = userEvent.setup();
    await renderRoute('/notifications');
    const trigger = await screen.findByRole('button', { name: '알림 보내기' });
    trigger.focus();

    await user.keyboard('{Enter}');
    expect(await screen.findByRole('dialog')).toBeVisible();
    await user.keyboard('{Escape}');

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: '알림 보내기' })).toHaveFocus();
  });

  it('알림 발송 성공 시 모달을 닫고 성공 스낵바를 표시한다', async () => {
    const user = userEvent.setup();
    let requestBody: unknown;
    let idempotencyKey: string | null = null;
    server.use(
      http.post(`${apiBaseUrl}/api/admin/notifications`, async ({ request }) => {
        requestBody = await request.json();
        idempotencyKey = request.headers.get('Idempotency-Key');

        return HttpResponse.json(
          { id: 2001, status: 'QUEUED', scheduledAt: null },
          { status: 202 },
        );
      }),
    );

    await renderRoute('/notifications');
    await user.click(await screen.findByRole('button', { name: '알림 보내기' }));
    await user.type(screen.getByRole('textbox', { name: /내용/ }), '출석 안내를 확인해 주세요.');
    await user.click(screen.getByRole('button', { name: '보내기' }));

    await waitFor(() => {
      expect(requestBody).toEqual({
        content: '출석 안내를 확인해 주세요.',
        targetRole: 'PLAYER',
        position: 'ALL',
        scheduledAt: null,
      });
      expect(idempotencyKey).toEqual(expect.any(String));
    });
    expect(await screen.findByText('알림을 성공적으로 보냈어요.')).toBeVisible();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('예약 취소 요청이 401이면 화면을 유지하고 토스트를 표시한다', async () => {
    server.use(
      http.post(`${apiBaseUrl}/api/admin/notifications/:notificationId/cancel`, () =>
        HttpResponse.json({}, { status: 401 }),
      ),
    );
    const user = userEvent.setup();
    const router = await renderRoute('/notifications');
    await user.click(
      await screen.findByRole('button', {
        name: '3차 세미나가 내일 오후 2시에 시작돼요. 장소를 다시 확인해 주세요. 더보기',
      }),
    );
    await user.click(screen.getByRole('menuitem', { name: '예약 취소' }));
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: '예약 취소' }),
    );
    expect(await screen.findByText('로그인이 만료되었어요. 다시 로그인해 주세요.')).toBeVisible();
    expect(screen.getByRole('alertdialog')).toBeVisible();
    expect(router.state.location.pathname).toBe('/notifications');
  });

  it('예약 취소 대상이 없으면 모달을 유지하고 하단 스낵바로 안내한다', async () => {
    const user = userEvent.setup();
    server.use(
      http.post(`${apiBaseUrl}/api/admin/notifications/:notificationId/cancel`, () =>
        HttpResponse.json({ code: 'NOTIFICATION_NOT_FOUND', message: 'private' }, { status: 404 }),
      ),
    );

    await renderRoute('/notifications');
    await user.click(
      await screen.findByRole('button', {
        name: '3차 세미나가 내일 오후 2시에 시작돼요. 장소를 다시 확인해 주세요. 더보기',
      }),
    );
    await user.click(screen.getByRole('menuitem', { name: '예약 취소' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent('예약 알림을 취소할까요?');
    expect(screen.queryByRole('menuitem', { name: '예약 취소' })).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: '예약 취소' }));

    expect(
      await screen.findByText('예약 알림을 찾을 수 없어요. 목록을 새로고침해 주세요.'),
    ).toBeVisible();
    expect(screen.getByRole('alertdialog')).toBeVisible();
  });
});
