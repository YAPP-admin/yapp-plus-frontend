import type * as SeedDesign from '@seed-design/react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createBrowserHistory, createMemoryHistory, RouterProvider } from '@tanstack/react-router';
import { QueryClient } from '@tanstack/react-query';
import { HttpResponse, http } from 'msw';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  AdminAfterpartyResponse,
  AdminPostDetailResponse,
  AdminPostListResponse,
  AdminPostRecipientListResponse,
} from '@yapp-plus/api/generated';
import { zAfterpartyUpdateRequest } from '@yapp-plus/api/generated';
import { apiBaseUrl, server } from './mocks/server';
import { Providers } from './providers';
import { getRouter } from './router';
import { clearAdminAccessToken, saveAdminAccessToken } from './features/login';
import type * as RootRouteModule from './routes/__root';
import { memberImportHeaders } from './pages/member-import/model/import-file';
import { fakeGenerationRosterListEntryResponse } from '@yapp-plus/api/generated/faker';

const noticeListResponse: AdminPostListResponse = {
  totalPostCount: 3,
  nextCursor: null,
  items: [
    {
      postId: 101,
      title: '예시 세션 안내',
      publishedAt: '2026-10-20T00:00:00Z',
      type: 'SESSION',
      audience: { type: 'GROUP', target: 'ALL_USERS', positions: [] },
      recipientCount: 4,
      readCount: 1,
      deadlineDate: null,
      daysUntilDeadline: null,
    },
    {
      postId: 102,
      title: '예시 제출 안내',
      publishedAt: '2026-10-21T00:00:00Z',
      type: 'ASSIGNMENT',
      audience: { type: 'GROUP', target: 'PLAYER', positions: [] },
      recipientCount: 4,
      readCount: 0,
      deadlineDate: '2026-11-01',
      daysUntilDeadline: 7,
    },
    {
      postId: 103,
      title: '예시 운영 안내',
      publishedAt: '2026-10-22T00:00:00Z',
      type: 'OPERATION',
      audience: { type: 'GROUP', target: 'COMPLETED_MEMBER', positions: [] },
      recipientCount: 1,
      readCount: 0,
      deadlineDate: null,
      daysUntilDeadline: null,
    },
  ],
};

const noticeDetailResponse: AdminPostDetailResponse = {
  postId: 101,
  title: '예시 세션 안내',
  contentMarkdown: '화면 검증용 예시 공지입니다.',
  type: 'SESSION',
  audience: { type: 'GROUP', target: 'ALL_USERS', positions: [] },
  createdAt: '2026-10-20T00:00:00Z',
  publishedAt: '2026-10-20T00:00:00Z',
  updatedAt: '2026-10-20T00:00:00Z',
  recipientCount: 2,
  readCount: 1,
  assignment: null,
  images: [
    {
      imageKey: 'demo-image',
      filename: '세션 안내.PNG',
      contentType: 'image/png',
      sizeBytes: 1,
      displayOrder: 0,
      readUrl: 'https://api.yapp.test/images/demo-image',
    },
  ],
};

const noticeRecipientsResponse: AdminPostRecipientListResponse = {
  asOf: '2026-10-20T02:00:00Z',
  recipientCount: 2,
  readCount: 1,
  nextCursor: null,
  items: [
    {
      userId: 11,
      name: '예시 웹회원',
      generationNumber: 30,
      position: 'WEB',
      read: true,
      readAt: '2026-10-20T01:00:00Z',
    },
    {
      userId: 12,
      name: '예시 디자인회원',
      generationNumber: 30,
      position: 'DESIGN',
      read: false,
      readAt: null,
    },
  ],
};

// 기존 라우팅 회귀는 데스크톱 레이아웃에서 검증합니다.
vi.mock('@seed-design/react', async (importOriginal) => ({
  ...(await importOriginal<typeof SeedDesign>()),
  useBreakpointValue: () => false,
}));

vi.mock('./routes/__root', async (importOriginal) => {
  const original = await importOriginal<typeof RootRouteModule>();

  // 실제 라우트 설정은 유지하고 테스트의 body 안에 html 문서가 중첩되는 것만 피한다.
  Object.assign(original.Route.options, {
    shellComponent: ({ children }: { children: ReactNode }) => <Providers>{children}</Providers>,
  });

  return original;
});

beforeEach(() => {
  localStorage.clear();
  saveAdminAccessToken('router-test-token');
  server.use(
    http.get(`${apiBaseUrl}/api/admin/generations/:generationId/posts`, () =>
      HttpResponse.json(noticeListResponse),
    ),
    http.get(`${apiBaseUrl}/api/admin/generations/:generationId/posts/:postId`, () =>
      HttpResponse.json(noticeDetailResponse),
    ),
    http.get(`${apiBaseUrl}/api/admin/generations/:generationId/posts/:postId/recipients`, () =>
      HttpResponse.json(noticeRecipientsResponse),
    ),
  );
});

afterEach(() => {
  clearAdminAccessToken();
});

async function renderRoute(
  path: string,
  history = createMemoryHistory({ initialEntries: [path] }),
) {
  const router = getRouter();
  router.update({ history });
  await router.load();
  render(<RouterProvider router={router} />);

  return router;
}

async function waitForAdminWorkspace() {
  return screen.findByRole('navigation', { name: '주요 메뉴' });
}

describe('관리자 라우팅', () => {
  it('뒤풀이 상세에서 응답 필터를 선택한다', async () => {
    const user = userEvent.setup();
    await renderRoute('/dining/9001');

    expect(await screen.findByRole('heading', { name: '33기 겨울 뒤풀이' })).toBeVisible();
    expect(
      within(screen.getByRole('region', { name: '소개 글' })).getByText(
        '한 해를 마무리하며 함께 식사해요.',
      ),
    ).toBeVisible();
    const filters = screen.getByRole('navigation', { name: '응답 상태 필터' });
    const attending = within(filters).getByRole('button', { name: '참석' });
    await user.click(attending);

    expect(attending).toHaveAttribute('aria-pressed', 'true');
    expect(within(filters).getByRole('button', { name: '전체' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('뒤풀이 상세에서 수정 화면으로 이동해 제목·일정을 저장하고 상세로 돌아온다', async () => {
    const user = userEvent.setup();
    let afterparty: AdminAfterpartyResponse = {
      hyperlink: null,
      afterpartyId: 9001,
      generationId: 33,
      generationNumber: 33,
      title: '33기 겨울 뒤풀이',
      content: '한 해를 마무리하며 함께 식사해요.',
      startsAt: '2099-12-12T09:00:00Z',
      startsAtDisplay: '2099.12.12 (토) 18:00',
      deadline: '2099-12-10T14:59:00Z',
      deadlineDisplay: '2099.12.10 (목) 23:59',
      invitationRoles: ['PLAYER', 'STAFF'],
      state: 'OPEN',
      counts: {
        totalCount: 3,
        respondedCount: 2,
        attendingCount: 2,
        notAttendingCount: 0,
        unansweredCount: 1,
      },
    };
    const updateBodies: unknown[] = [];
    server.use(
      http.get(`${apiBaseUrl}/api/admin/afterparties/9001`, () => HttpResponse.json(afterparty)),
      http.patch(`${apiBaseUrl}/api/admin/afterparties/9001`, async ({ request }) => {
        const body: unknown = await request.json();
        updateBodies.push(body);

        // 일정은 offset 포함 문자열이라 생성 Zod의 UTC 형식과 다르므로 제목만 검증해 반영합니다.
        const { title } = zAfterpartyUpdateRequest.pick({ title: true }).parse(body);
        afterparty = { ...afterparty, title };

        return HttpResponse.json(afterparty);
      }),
    );
    const router = await renderRoute('/dining/9001');

    await user.click(await screen.findByRole('link', { name: '수정' }));

    const form = await screen.findByRole('form', { name: '뒤풀이 수정' });
    expect(
      within(form).getByText(/초대 범위 운영진·활동회원 · 33기 · 수정할 수 없어요/),
    ).toBeVisible();
    const title = within(form).getByRole('textbox', { name: '제목' });
    expect(title).toHaveValue('33기 겨울 뒤풀이');
    expect(within(form).getByRole('button', { name: '저장하기' })).toBeEnabled();
    await user.clear(title);
    await user.type(title, '  33기 연말 뒤풀이  ');
    await user.click(within(form).getByRole('button', { name: '저장하기' }));

    expect(await screen.findByRole('heading', { name: '33기 연말 뒤풀이' })).toBeVisible();
    expect(router.state.location.pathname).toBe('/dining/9001');
    expect(updateBodies).toEqual([
      {
        title: '33기 연말 뒤풀이',
        content: '한 해를 마무리하며 함께 식사해요.',
        startsAt: '2099-12-12T18:00:00+09:00',
        deadline: '2099-12-10T23:59:00+09:00',
      },
    ]);
  });

  it('지난 조사 기한은 수정 화면 진입 시 오류를 묶음당 한 번만 표시한다', async () => {
    server.use(
      http.get(`${apiBaseUrl}/api/admin/afterparties/9001`, () =>
        HttpResponse.json({
          afterpartyId: 9001,
          generationId: 33,
          generationNumber: 33,
          title: '33기 겨울 뒤풀이',
          content: '한 해를 마무리하며 함께 식사해요.',
          startsAt: '2099-12-12T09:00:00Z',
          deadline: '2020-12-10T14:59:00Z',
          hyperlink: null,
          invitationRoles: ['STAFF'],
          state: 'CLOSED',
        } satisfies AdminAfterpartyResponse),
      ),
    );
    await renderRoute('/dining/9001/edit');

    const form = await screen.findByRole('form', { name: '뒤풀이 수정' });
    expect(within(form).getAllByText('미래 시각을 선택해 주세요.')).toHaveLength(1);
    expect(within(form).getByRole('button', { name: '저장하기' })).toBeDisabled();
  });

  it('시작한 뒤풀이는 수정 진입점을 숨기고 직접 진입해도 수정을 막는다', async () => {
    await renderRoute('/dining/9002');
    expect(await screen.findByRole('heading', { name: '33기 가을 뒤풀이' })).toBeVisible();
    expect(screen.queryByRole('link', { name: '수정' })).not.toBeInTheDocument();

    await renderRoute('/dining/9002/edit');
    expect(await screen.findByText('이미 시작한 뒤풀이는 수정할 수 없어요.')).toBeVisible();
    expect(screen.queryByRole('form', { name: '뒤풀이 수정' })).not.toBeInTheDocument();
  });

  it('개발 환경의 회원 목록에 고정 예시 입력을 전달한다', async () => {
    vi.stubEnv('DEV', true);

    try {
      await renderRoute('/members');
      expect(await screen.findByRole('table', { name: '33기 회원 목록' })).toBeVisible();
      expect(screen.getByText('예시 회원 1')).toBeVisible();
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('메뉴에서 소모임을 찾아 상세를 열고 검색한 목록으로 돌아온다', async () => {
    const user = userEvent.setup();
    const router = await renderRoute('/sessions');

    await user.click(await screen.findByRole('link', { name: '소모임' }));
    await user.type(await screen.findByRole('searchbox', { name: '소모임 이름 검색' }), 'iOS');
    await waitFor(() => expect(router.state.location.search).toEqual({ q: 'iOS' }));
    expect(await screen.findByRole('button', { name: '종료 0' })).toBeVisible();

    await user.click(screen.getByRole('link', { name: 'iOS 아키텍처 소모임' }));
    expect(
      await screen.findByRole('heading', { name: 'iOS 아키텍처 소모임', level: 1 }),
    ).toBeVisible();
    const location = within(screen.getByRole('navigation', { name: '현재 위치' }));
    expect(location.getByText('커뮤니티')).toBeVisible();
    expect(location.getByText('소모임 상세')).toBeVisible();
    const menu = screen.getByRole('navigation', { name: '주요 메뉴' });
    const activeLinks = [...menu.querySelectorAll('[aria-current]')];
    expect(activeLinks).toHaveLength(1);
    expect(activeLinks[0]).toHaveTextContent('소모임');

    // 주차 패널을 열고 닫아도 돌아갈 검색어를 유지합니다.
    await user.click(screen.getByRole('button', { name: '3주차 인증 글 보기' }));
    await user.click(await screen.findByRole('button', { name: '인증 글 닫기' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    await user.click(screen.getByRole('link', { name: '소모임 목록' }));
    expect(await screen.findByRole('searchbox', { name: '소모임 이름 검색' })).toHaveValue('iOS');
    expect(router.state.location.search).toEqual({ q: 'iOS' });

    await user.click(within(menu).getByRole('link', { name: '소모임' }));
    await waitFor(() => expect(screen.getByRole('searchbox')).toHaveValue(''));
  });

  it('소모임 탭을 URL에 남기고 뒤로가기로 이전 탭을 복원한다', async () => {
    const user = userEvent.setup();
    const router = await renderRoute('/gatherings?tab=UNKNOWN');

    await user.click(await screen.findByRole('button', { name: '종료 1' }));
    expect(await screen.findByText('디자인 시스템 읽기 모임')).toBeVisible();
    expect(router.state.location.search).toEqual({ tab: 'ENDED' });

    act(() => router.history.back());
    expect(await screen.findByText('iOS 아키텍처 소모임')).toBeVisible();
    expect(screen.queryByText('디자인 시스템 읽기 모임')).not.toBeInTheDocument();
  });

  it('종료 탭에서 상세를 열고 주차 패널을 닫아도 종료 탭으로 돌아온다', async () => {
    const user = userEvent.setup();
    const router = await renderRoute('/gatherings?tab=ENDED');

    await user.click(await screen.findByRole('link', { name: '디자인 시스템 읽기 모임' }));
    await user.click(await screen.findByRole('button', { name: '3주차 인증 글 보기' }));
    await user.click(await screen.findByRole('button', { name: '인증 글 닫기' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    await user.click(screen.getByRole('link', { name: '소모임 목록' }));
    expect(await screen.findByRole('link', { name: '디자인 시스템 읽기 모임' })).toBeVisible();
    expect(router.state.location.search).toEqual({ tab: 'ENDED' });
  });

  it('소모임을 종료하면 상세에 머물며 종료 상태로 바뀐다', async () => {
    const user = userEvent.setup();
    const router = await renderRoute('/gatherings/1');

    await user.click(await screen.findByRole('button', { name: '종료' }));
    const dialog = await screen.findByRole('alertdialog', { name: '소모임을 종료할까요?' });
    await user.click(within(dialog).getByRole('button', { name: '종료' }));

    expect(await screen.findByText('소모임을 종료했어요.')).toBeVisible();
    expect(screen.queryByRole('button', { name: '종료' })).not.toBeInTheDocument();
    expect(screen.getByText('마지막 주')).toBeVisible();
    expect(router.state.location.pathname).toBe('/gatherings/1');
  });

  it('인증 기록이 없는 소모임을 삭제하면 보던 목록으로 돌아간다', async () => {
    const deleted: string[] = [];
    server.use(
      http.get(`${apiBaseUrl}/api/admin/gatherings/:id/certification-status`, () =>
        HttpResponse.json({
          gatheringId: 1,
          title: 'iOS 아키텍처 소모임',
          activityStartedAt: '2026-11-29T15:00:00Z',
          activityEndsAt: '2099-02-20T15:00:00Z',
          leaderName: '개발 모임장',
          participantCount: 6,
          completedWeekCount: 0,
          countedWeekCount: 0,
          currentWeekStatus: 'IN_PROGRESS',
          participationTarget: null,
          weeks: [],
        }),
      ),
      http.delete(`${apiBaseUrl}/api/admin/gatherings/:id`, ({ params }) => {
        deleted.push(String(params.id));

        return new HttpResponse(null, { status: 204 });
      }),
    );
    const user = userEvent.setup();
    const router = await renderRoute('/gatherings/1?q=iOS');

    await user.click(await screen.findByRole('button', { name: '삭제' }));
    const dialog = await screen.findByRole('alertdialog', { name: '소모임을 삭제할까요?' });
    await user.click(within(dialog).getByRole('button', { name: '삭제' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings'));
    expect(router.state.location.search).toEqual({ q: 'iOS' });
    expect(deleted).toEqual(['1']);
  });

  it('상세가 없는 시작 전 소모임은 목록에서 삭제하고 목록을 다시 조회한다', async () => {
    let isDeleted = false;
    server.use(
      http.delete(`${apiBaseUrl}/api/admin/gatherings/:id`, () => {
        isDeleted = true;

        return new HttpResponse(null, { status: 204 });
      }),

      // 삭제 전에는 응답하지 않아 기본 예시 목록을 그대로 사용합니다.
      http.get(`${apiBaseUrl}/api/admin/gatherings`, () =>
        isDeleted
          ? HttpResponse.json({ items: [], operatingCount: 0, endedCount: 0, nextCursor: null })
          : undefined,
      ),
    );
    const user = userEvent.setup();
    await renderRoute('/gatherings');

    await user.click(await screen.findByRole('button', { name: '주말 알고리즘 스터디 삭제' }));
    const dialog = await screen.findByRole('alertdialog', { name: '소모임을 삭제할까요?' });
    await user.click(within(dialog).getByRole('button', { name: '삭제' }));

    expect(await screen.findByText('소모임을 삭제했어요.')).toBeVisible();
    expect(await screen.findByText('운영 중인 소모임이 없어요.')).toBeVisible();
  });

  it('소모임 주차 패널을 URL로 열고 뒤로가기로 닫으며 다른 주차의 글을 섞지 않는다', async () => {
    const user = userEvent.setup();
    const router = await renderRoute('/gatherings/1');

    await user.click(await screen.findByRole('button', { name: '3주차 인증 글 보기' }));
    expect(await screen.findByRole('dialog', { name: '3주차 인증 · 개발 회원 A' })).toBeVisible();
    expect(router.state.location.search).toEqual({ week: 3 });

    act(() => router.history.back());
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(router.state.location.pathname).toBe('/gatherings/1');

    await user.click(await screen.findByRole('button', { name: '2주차 인증 글 보기' }));
    expect(screen.queryByRole('dialog', { name: /개발 회원 A/ })).not.toBeInTheDocument();
    expect(await screen.findByRole('dialog', { name: '2주차 인증 · 탈퇴 사용자' })).toBeVisible();

    await user.click(screen.getByRole('button', { name: '인증 글 닫기' }));
    await waitFor(() => expect(router.state.location.search).toEqual({}));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it.each(['1', '99', 'abc', '-1'])(
    '인증 글을 열 수 없는 주차(%s) 주소에서는 패널 없이 현황을 표시한다',
    async (week) => {
      await renderRoute(`/gatherings/1?week=${week}`);

      expect(await screen.findByRole('table', { name: '주차별 인증' })).toBeVisible();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    },
  );

  it.each(['/gatherings', '/gatherings/1'])(
    '운영 환경에서는 %s 주소로 직접 들어와도 404를 표시하고 조회하지 않는다',
    async (path) => {
      vi.stubEnv('DEV', false);
      const onRequest = vi.fn<() => void>();
      server.use(
        http.get(`${apiBaseUrl}/api/admin/gatherings*`, () => {
          onRequest();

          return new HttpResponse(null, { status: 503 });
        }),
        http.get(`${apiBaseUrl}/api/admin/gatherings/:gatheringId/certification-status`, () => {
          onRequest();

          return new HttpResponse(null, { status: 503 });
        }),
      );

      try {
        await renderRoute(path);
        expect(
          await screen.findByRole('heading', { name: '페이지를 찾을 수 없어요' }),
        ).toBeVisible();
        expect(onRequest).not.toHaveBeenCalled();
      } finally {
        vi.unstubAllEnvs();
      }
    },
  );

  it('운영 환경에서는 소모임 메뉴를 숨긴다', async () => {
    vi.stubEnv('DEV', false);

    try {
      await renderRoute('/sessions');
      const menu = within(await waitForAdminWorkspace());
      expect(menu.getByRole('link', { name: '세션 관리' })).toBeVisible();
      expect(menu.queryByText(/소모임|커뮤니티/)).not.toBeInTheDocument();
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('운영 환경의 회원 목록은 생성 API 응답을 표시한다', async () => {
    vi.stubEnv('DEV', false);

    try {
      await renderRoute('/members');
      expect(await screen.findByRole('table', { name: '33기 회원 목록' })).toBeVisible();
      expect(screen.getByText('개발 회원 A')).toBeVisible();
      expect(screen.queryByText(/예시 회원/)).not.toBeInTheDocument();
    } finally {
      vi.unstubAllEnvs();
    }
  });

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

  it('팀 매핑 필터를 URL에 남기고 뒤로가기에서 원래 필터를 복원한다', async () => {
    const user = userEvent.setup();
    const router = await renderRoute('/members/teams');

    expect(await screen.findByRole('heading', { name: '팀 목록', level: 2 })).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Orbit', level: 2 })).toBeVisible();

    await user.click(screen.getByRole('radio', { name: '미배정 회원 · 10' }));

    await waitFor(() =>
      expect(router.state.location.href).toBe('/members/teams?filter=unassigned'),
    );
    expect(screen.getByRole('heading', { name: '미배정 회원 10명', level: 3 })).toBeVisible();

    act(() => router.history.back());

    expect(await screen.findByRole('heading', { name: 'Orbit', level: 2 })).toBeVisible();
    expect(screen.getByRole('radio', { name: '전체 팀 · 9' })).toBeChecked();
  });

  it('미배정 배정 예정이 있으면 필터 이동 전에 이탈을 확인한다', async () => {
    const user = userEvent.setup();
    const router = await renderRoute('/members/teams');
    await waitForAdminWorkspace();
    await screen.findByRole('heading', { name: '팀 목록', level: 2 });

    await user.click(screen.getByRole('radio', { name: '미배정 회원 · 10' }));
    await screen.findByRole('heading', { name: '미배정 회원 10명' });

    await user.click(screen.getByRole('combobox', { name: '이도윤 대상 팀' }));
    const orbitOptions = await screen.findAllByRole('option', { name: 'Orbit으로 배정' });
    const orbitOption = orbitOptions.find((option) => option.closest('[data-hidden]') === null);

    if (orbitOption === undefined) {
      throw new Error('Orbit 배정 옵션을 찾을 수 없습니다.');
    }
    await user.click(orbitOption);

    await user.click(screen.getByRole('radio', { name: '전체 팀 · 9' }));
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('변경을 버리고 나갈까요?');
    expect(router.state.location.href).toBe('/members/teams?filter=unassigned');

    await user.click(screen.getByRole('button', { name: '계속 편집' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(router.state.location.href).toBe('/members/teams?filter=unassigned');

    await user.click(screen.getByRole('radio', { name: '전체 팀 · 9' }));
    await user.click(await screen.findByRole('button', { name: '변경 버리기' }));
    await waitFor(() => expect(router.state.location.href).toBe('/members/teams'));
    expect(await screen.findByRole('heading', { name: 'Orbit', level: 2 })).toBeVisible();
  }, 10000);

  it('클라이언트 이동으로 로그인에 진입하면 대시보드 메뉴가 사라진다', async () => {
    const router = await renderRoute('/');

    await act(async () => router.navigate({ to: '/login' }));

    expect(await screen.findByRole('heading', { name: 'YAPP Admin' })).toBeVisible();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });
});

describe('세션 목록 탐색', () => {
  it.each([
    ['/sessions', '전체'],
    ['/sessions?type=offline', '정규 세션'],
    ['/sessions?type=team', '팀 세션'],
    ['/sessions?type=unknown', '전체'],
    ['/sessions?type=%5B%22team%22%5D', '전체'],
    ['/sessions?type=true', '전체'],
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

describe('회원 목록 URL 상태', () => {
  it('직접 접근과 뒤로가기에서 검색·직군 결과 및 총원을 복원한다', async () => {
    const user = userEvent.setup();
    const router = await renderRoute('/members?q=회원&part=web');
    const list = within(await screen.findByRole('region', { name: '회원 목록' }));
    expect(await screen.findByText('예시 회원 5')).toBeVisible();
    expect(list.getByText('1', { selector: 'strong' })).toBeVisible();
    expect(list.getAllByRole('rowheader')).toHaveLength(1);
    await user.click(screen.getByRole('combobox', { name: '직군' }));
    await user.click(await screen.findByRole('option', { name: 'Android' }));
    expect(await screen.findByText('예시 회원 3')).toBeVisible();
    act(() => router.history.back());
    expect(await screen.findByText('예시 회원 5')).toBeVisible();
    expect(screen.getByRole('searchbox')).toHaveValue('회원');
  });

  it('한글 조합 입력을 유지하면서 결과를 갱신하고 Enter는 제출하지 않는다', async () => {
    const user = userEvent.setup();
    const router = await renderRoute('/members');
    const input = await screen.findByRole('searchbox');
    await user.click(input);
    fireEvent.compositionStart(input);

    // 조합 도중 부분 입력 상태를 직접 전달해 URL 동기화를 검증합니다.
    // oxlint-disable-next-line testing-library/prefer-user-event
    fireEvent.change(input, { target: { value: 'ㅎ' } });
    await waitFor(() => expect(router.state.location.search).toEqual({ q: 'ㅎ' }));
    // oxlint-disable-next-line testing-library/prefer-user-event
    fireEvent.change(input, { target: { value: '회원' } });
    fireEvent.compositionEnd(input);
    await waitFor(() => expect(input).toHaveValue('회원'));
    expect(screen.getByRole('searchbox')).toBe(input);
    expect(input).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(router.state.location.search).toEqual({ q: '회원' });
    expect(screen.queryByRole('button', { name: '검색' })).not.toBeInTheDocument();
    await user.clear(input);
    await user.type(input, '없는이름');
    expect(await screen.findByRole('heading', { name: '검색 결과가 없어요' })).toBeVisible();
    expect(screen.getByText('0', { selector: 'strong' })).toBeVisible();
  });

  it('복합 쿼리를 복원하고 탭과 필터 변경 시 다른 조건을 보존한다', async () => {
    const user = userEvent.setup();
    const router = await renderRoute(
      '/members?tab=pending&q=Kim&part=web&team=team-1&role=admin&status=active',
    );
    expect(await screen.findByRole('heading', { name: '가입 대기', level: 2 })).toBeVisible();
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: '회원 목록 구분' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /가입 신청 가입 대기/ })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByRole('link', { name: '회원 목록' })).not.toHaveAttribute('aria-current');

    await user.click(screen.getByRole('link', { name: '회원 목록' }));

    await waitFor(() => expect(router.state.location.search).not.toHaveProperty('tab'));
    expect(router.state.location.search).toEqual({
      q: 'Kim',
      part: 'web',
      team: 'team-1',
    });

    expect(screen.getByRole('link', { name: '회원 목록' })).toHaveAttribute('aria-current', 'page');

    await user.click(screen.getByRole('combobox', { name: '직군' }));
    await user.click(await screen.findByRole('option', { name: 'iOS' }));

    await waitFor(() => expect(router.state.location.search.part).toBe('ios'));
    expect(router.state.location.search).toMatchObject({
      q: 'Kim',
      team: 'team-1',
    });
  });

  it.each(['/members', '/members?tab=bad&q=%5B%22Kim%22%5D&part=common&role=false&status=bad'])(
    '%s의 기본 상태를 표시한다',
    async (path) => {
      await renderRoute(path);

      expect(await screen.findByRole('searchbox')).toHaveValue('');

      for (const filter of screen.getAllByRole('combobox').filter((combobox) => {
        return combobox.getAttribute('aria-label') !== '기수 선택';
      })) {
        expect(filter).toHaveTextContent(/모든 (직군|권한|상태)/);
      }
      expect(screen.getByRole('link', { name: '회원 목록' })).toHaveAttribute(
        'aria-current',
        'page',
      );
    },
  );

  it('입력 즉시 q만 replace하며 포커스와 history 길이를 유지한다', async () => {
    const user = userEvent.setup();
    const router = await renderRoute('/members?part=web');
    const input = await screen.findByRole('searchbox');
    const length = router.history.length;

    await user.type(input, '김민수');

    expect(input).toHaveFocus();

    await waitFor(() => expect(router.state.location.search).toEqual({ part: 'web', q: '김민수' }));
    expect(router.history.length).toBe(length);
  });

  it('입력과 지우기를 즉시 반영하고 빈 검색어는 q만 생략한다', async () => {
    const user = userEvent.setup();
    const router = await renderRoute('/members?part=web&q=old');

    await user.clear(await screen.findByRole('searchbox'));
    await user.type(screen.getByRole('searchbox'), 'Kim');
    await waitFor(() => expect(router.state.location.search).toEqual({ part: 'web', q: 'Kim' }));

    await user.clear(screen.getByRole('searchbox'));
    await waitFor(() => expect(router.state.location.search).toEqual({ part: 'web' }));
  });

  it('직군 변경과 history 이동에서 실시간 검색어와 포커스를 유지한다', async () => {
    const user = userEvent.setup();
    const router = await renderRoute('/members?q=Kim');
    const input = await screen.findByRole('searchbox');
    await user.type(input, '미제출');
    const select = screen.getByRole('combobox', { name: '직군' });
    await user.click(select);
    await user.click(await screen.findByRole('option', { name: 'Web' }));
    await waitFor(() => expect(router.state.location.search.part).toBe('web'));
    expect(screen.getByRole('searchbox')).toBe(input);
    expect(input).toHaveValue('Kim미제출');
    await waitFor(() => expect(select).toHaveFocus());

    act(() => router.history.back());
    await waitFor(() => expect(router.state.location.search).toEqual({ q: 'Kim미제출' }));
    expect(input).toHaveValue('Kim미제출');

    act(() => router.history.forward());
    await waitFor(() => expect(router.state.location.search.part).toBe('web'));
    expect(input).toHaveValue('Kim미제출');
  });

  it('다른 검색 URL과 메뉴로 이동하면 해당 URL 검색어를 표시한다', async () => {
    const user = userEvent.setup();
    const router = await renderRoute('/members?q=old');

    await user.type(await screen.findByRole('searchbox'), '미제출');
    await act(async () => router.navigate({ to: '/members', search: { q: 'new' } }));

    expect(screen.getByRole('searchbox')).toHaveValue('new');

    await user.type(screen.getByRole('searchbox'), '미제출');
    await user.click(screen.getByRole('link', { name: '세션 관리' }));

    await waitFor(() => expect(router.state.location.href).toBe('/sessions'));

    await user.click(screen.getByRole('link', { name: '회원 목록' }));

    expect(await screen.findByRole('searchbox')).toHaveValue('');
    expect(router.state.location.href).toBe('/members');
  });
});

describe('명단 업로드 진입점', () => {
  it('메뉴에서 명단을 확인하고 업로드 성공 후 캐시를 갱신한 조회 화면으로 이동한다', async () => {
    const user = userEvent.setup();
    let registered = false;
    server.use(
      http.get(`${apiBaseUrl}/api/admin/generations/:generationId/roster-entries`, () =>
        HttpResponse.json({
          items: registered
            ? [
                {
                  ...fakeGenerationRosterListEntryResponse(),
                  rosterEntryId: 8001,
                  generationId: 33,
                  name: '신규 명단 회원',
                  phoneNumber: '+821099999999',
                  position: 'WEB',
                  role: 'PLAYER',
                },
              ]
            : [],
          nextCursor: null,
        }),
      ),
      http.post(`${apiBaseUrl}/api/admin/generations/:generationId/roster-registrations`, () => {
        registered = true;

        return HttpResponse.json(
          {
            registrationId: 9001,
            generationId: 33,
            rows: [{ clientRowId: '2', rosterEntryId: 8001, action: 'CREATED' }],
            createdCount: 1,
            updatedCount: 0,
            unchangedCount: 0,
          },
          { status: 201 },
        );
      }),
    );
    const router = await renderRoute('/members');
    const rosterLink = await screen.findByRole('link', { name: '업로드 명단' });

    for (let index = 0; index < 20 && document.activeElement !== rosterLink; index += 1) {
      await user.tab();
    }
    expect(rosterLink).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(
      await screen.findByRole('heading', { name: '조회할 업로드 명단이 없어요' }),
    ).toBeVisible();
    const menu = screen.getByRole('navigation', { name: '주요 메뉴' });
    expect(within(menu).getByRole('link', { name: '업로드 명단' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(menu.querySelectorAll('[aria-current]')).toHaveLength(1);
    await user.click(screen.getByRole('link', { name: '명단 업로드' }));
    await user.upload(
      await screen.findByLabelText('회원 명단 파일'),
      new File(
        [`${memberImportHeaders.join(',')}\n신규 명단 회원,01099999999,33,web,active-member`],
        'new-roster.csv',
        { type: 'text/csv' },
      ),
    );
    await user.click(await screen.findByRole('button', { name: '회원 명단 반영' }));
    await user.click(await screen.findByRole('button', { name: '업로드 명단으로 이동' }));
    expect(await screen.findByText('신규 명단 회원')).toBeVisible();
    expect(router.state.location.pathname).toBe('/members/roster');
  });

  it('회원 목록에서 수정 모달을 열고 취소하면 원본 목록으로 돌아온다', async () => {
    const user = userEvent.setup();
    await renderRoute('/members');

    const editButton = await screen.findByRole('button', { name: '예시 회원 1 더보기' });
    await user.click(editButton);

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('예시 회원 1 회원의 정보를 수정해요.');

    await user.click(within(dialog).getByRole('button', { name: '취소' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByRole('table', { name: '33기 회원 목록' })).toBeVisible();
    expect(editButton).toHaveFocus();
  });

  it('업로드 결과를 미리보고 목록으로 복귀한다', async () => {
    const user = userEvent.setup();
    server.use(
      http.get(`${apiBaseUrl}/api/admin/generations/:generationId/roster-entries`, () =>
        HttpResponse.json({ items: [], nextCursor: null }),
      ),
    );
    const router = await renderRoute('/members/import');
    await waitForAdminWorkspace();
    const file = new File(
      [
        `${memberImportHeaders.join(',')}
새 회원,01012345678,33,web,active-member`,
      ],
      'members.csv',
      { type: 'text/csv' },
    );

    await user.upload(screen.getByLabelText('회원 명단 파일'), file);

    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('members.csv 파일을 읽었어요.'),
    );
    await waitFor(() =>
      expect(screen.getByRole('table', { name: 'CSV 회원 명단 검증 결과' })).toBeVisible(),
    );

    await user.click(screen.getByRole('link', { name: '회원 목록으로 돌아가기' }));

    expect(await screen.findByRole('table', { name: '33기 회원 목록' })).toBeVisible();
    expect(router.state.location.href).toBe('/members');
  });

  it('직접 접근하면 공통 메뉴와 업로드 안내만 표시한다', async () => {
    const router = await renderRoute('/members/import');

    expect(await screen.findByRole('heading', { name: '명단 업로드', level: 1 })).toBeVisible();
    expect(
      screen.getByText('회원 관리', { exact: true }).closest('[aria-current]'),
    ).toHaveAttribute('aria-current', 'location');
    expect(screen.getByRole('link', { name: '회원 목록으로 돌아가기' })).toHaveAttribute(
      'href',
      '/members',
    );

    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: '직군' })).not.toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: '회원 목록 구분' })).not.toBeInTheDocument();
    expect(router.state.matches.some((match) => match.routeId === '/_dashboard/members/')).toBe(
      false,
    );
  });

  it('목록과 업로드의 명시적 이동은 필터를 초기화하고 뒤로가기는 이전 조건을 복원한다', async () => {
    const user = userEvent.setup();
    const router = await renderRoute('/members?q=Kim&part=web');
    const initialSearch = router.state.location.search;

    await user.click(await screen.findByRole('link', { name: '명단 업로드' }));

    await waitFor(() => expect(router.state.location.href).toBe('/members/import'));

    act(() => router.history.back());

    expect(await screen.findByRole('searchbox')).toHaveValue('Kim');
    expect(router.state.location.search).toEqual(initialSearch);

    act(() => router.history.forward());
    await user.click(await screen.findByRole('link', { name: '회원 목록으로 돌아가기' }));

    expect(await screen.findByRole('searchbox')).toHaveValue('');
    expect(router.state.location.href).toBe('/members');
  });

  it('키보드로 업로드 화면에 진입하고 목록에 복귀한다', async () => {
    const user = userEvent.setup();
    await renderRoute('/members');
    await waitForAdminWorkspace();

    const targetLink = screen.getByRole('link', { name: '명단 업로드' });

    for (let index = 0; index < 20 && document.activeElement !== targetLink; index += 1) {
      await user.tab();
    }
    expect(targetLink).toHaveFocus();

    await user.keyboard('{Enter}');
    const backLink = await screen.findByRole('link', { name: '회원 목록으로 돌아가기' });

    // 화면 전환 후 포커스 시작점을 정하고 실제 Tab 순서로 복귀 링크에 접근한다.
    screen.getByRole('link', { name: 'YAPP+ Admin' }).focus();

    for (let index = 0; index < 20 && document.activeElement !== backLink; index += 1) {
      await user.tab();
    }
    expect(backLink).toHaveFocus();

    await user.keyboard('{Enter}');

    expect(await screen.findByRole('searchbox')).toHaveValue('');
  });

  it('업로드 경로의 알 수 없는 하위 주소는 404를 표시한다', async () => {
    await renderRoute('/members/import/missing');

    expect(await screen.findByRole('heading', { name: '페이지를 찾을 수 없어요' })).toBeVisible();
    expect(screen.queryByRole('heading', { name: '명단 업로드' })).not.toBeInTheDocument();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });
});

describe('공지 목록 URL 상태', () => {
  it.each([
    ['/notices', '전체'],
    ['/notices?category=all', '전체'],
    ['/notices?category=session', '세션'],
    ['/notices?category=submission', '과제'],
    ['/notices?category=operation', '기타'],
    ['/notices?category=unknown', '전체'],
    ['/notices?category=%5B%22session%22%5D', '전체'],
    ['/notices?category=true', '전체'],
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
    ['?tab=unknown', '읽음 현황'],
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
