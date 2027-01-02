/** 회원 조회, 팀 배정, 명단 업로드와 주소 복원을 검증합니다. */
import { renderRoute, waitForAdminWorkspace } from './router-test';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, http } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { findOpenOption } from '~/shared/testing/find-open-option';
import { apiBaseUrl, server } from './mocks/server';
import { memberImportHeaders } from './pages/member-import/model/import-file';
import type { TeamResponse } from '@yapp-plus/api/generated';
import { fakeGenerationRosterListEntryResponse } from '@yapp-plus/api/generated/faker';

describe('관리자 라우팅', () => {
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

  it('팀원을 이동한 뒤 원본 팀의 최신 버전으로 남은 팀원을 저장한다', async () => {
    const user = userEvent.setup();
    const remaining = { membershipId: 11, name: '이수진', position: 'PM' } as const;
    const moving = { membershipId: 12, name: '김민서', position: 'WEB' } as const;
    const destinationMember = { membershipId: 21, name: '박지훈', position: 'PM' } as const;
    let source: TeamResponse = {
      teamId: 101,
      name: 'Orbit',
      serviceName: null,
      version: 3,
      totalMemberCount: 2,
      members: [remaining, moving],
    };
    let destination: TeamResponse = {
      teamId: 202,
      name: 'Pocket',
      serviceName: null,
      version: 2,
      totalMemberCount: 1,
      members: [destinationMember],
    };
    const teamsUrl = `${apiBaseUrl}/api/admin/generations/:generationId/teams`;
    const steps: unknown[] = [];
    server.use(
      http.get(teamsUrl, () => HttpResponse.json([source, destination])),
      http.get(`${apiBaseUrl}/api/admin/generations/:generationId/team-member-candidates`, () =>
        HttpResponse.json([]),
      ),
      http.get(`${teamsUrl}/101`, () => {
        steps.push('원본 팀 조회');

        return HttpResponse.json(source);
      }),
      http.put(`${teamsUrl}/202/members`, async ({ request }) => {
        steps.push(await request.json());
        source = { ...source, version: 4, totalMemberCount: 1, members: [remaining] };
        destination = {
          ...destination,
          version: 3,
          totalMemberCount: 2,
          members: [destinationMember, moving],
        };

        return HttpResponse.json(destination);
      }),
      http.put(`${teamsUrl}/101/members`, async ({ request }) => {
        steps.push(await request.json());

        return HttpResponse.json({ ...source, version: 5 });
      }),
    );

    await renderRoute('/members/teams');
    await waitForAdminWorkspace();
    await user.click(await screen.findByRole('button', { name: 'Orbit 더보기' }));
    const teamMenu = await screen.findByRole('menu', { name: 'Orbit 더보기' }, { timeout: 4000 });
    await user.click(within(teamMenu).getByRole('menuitem', { name: '수정하기' }));
    const dialog = await screen.findByRole('dialog', { name: '팀 수정하기' }, { timeout: 4000 });
    const memberMenuButton = within(dialog).getByRole('button', { name: '김민서 메뉴' });
    await user.click(memberMenuButton);
    const memberMenu = screen
      .getAllByRole('menu', { hidden: true })
      .find((menu) => menu.id === memberMenuButton.getAttribute('aria-controls'));

    if (!memberMenu) {
      throw new Error('선택한 팀원의 이동 메뉴를 찾을 수 없습니다.');
    }
    await user.click(
      within(memberMenu).getByRole('menuitem', { name: 'Pocket으로 이동', hidden: true }),
    );
    await user.click(within(dialog).getByRole('button', { name: '수정하기' }));

    expect(
      await screen.findByText('팀 정보를 수정했어요.', undefined, { timeout: 4000 }),
    ).toBeVisible();
    expect(steps).toEqual([
      {
        expectedVersion: 2,
        members: [
          { membershipId: 21, expectedCurrentTeamId: 202 },
          { membershipId: 12, expectedCurrentTeamId: 101 },
        ],
      },
      '원본 팀 조회',
      { expectedVersion: 4, members: [{ membershipId: 11, expectedCurrentTeamId: 101 }] },
    ]);
  }, 10000);

  it('미배정 배정 예정이 있으면 필터 이동 전에 이탈을 확인한다', async () => {
    const user = userEvent.setup();
    const router = await renderRoute('/members/teams');
    await waitForAdminWorkspace();
    await screen.findByRole('heading', { name: '팀 목록', level: 2 });

    await user.click(screen.getByRole('radio', { name: '미배정 회원 · 10' }));
    await screen.findByRole('heading', { name: '미배정 회원 10명' });

    await user.click(screen.getByRole('combobox', { name: '이도윤 대상 팀' }));
    const orbitOption = await findOpenOption('Orbit으로 배정');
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
