/** 뒤풀이와 소모임의 상세 진입, 수정, 삭제와 복귀를 검증합니다. */
import { renderRoute, waitForAdminWorkspace } from './router-test';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, http } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import type { AdminAfterpartyResponse } from '@yapp-plus/api/generated';
import { zAfterpartyUpdateRequest } from '@yapp-plus/api/generated';
import { apiBaseUrl, server } from './mocks/server';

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
});
