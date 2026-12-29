/** 소모임 만들기의 입력 오류 안내, 회원 고르기, 이미지 업로드와 저장을 검증합니다. */
import { Snackbar } from '@seed-design/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { OverlayProvider } from 'overlay-kit';
import { expect, it, vi } from 'vitest';
import { apiBaseUrl, server } from '~/mocks/server';
import { createAdminQueryClient } from '~/query-client';
import { gatheringFormDefaults, gatheringFormSchema } from '../model/gathering-form';
import { GatheringCreateDialog } from './gathering-create-dialog';

type User = ReturnType<typeof userEvent.setup>;

const GENERATIONS = [
  { generationId: 33, generationNumber: 33, generationName: '33기' },
  { generationId: 32, generationNumber: 32, generationName: '32기' },
];
const ENDPOINT = `${apiBaseUrl}/api/admin/gatherings`;
const IMAGE = new File(['image'], 'cover.png', { type: 'image/png' });

function candidate(userId: number, name: string, memberCategory: string | null = 'PLAYER') {
  return {
    membershipId: userId + 500,
    userId,
    name,
    memberCategory,
    position: 'WEB',
    assigned: false,
    currentTeam: null,
  };
}

/** 32기의 이전 운영진은 33기에도 속해 두 기수의 후보에 모두 나옵니다. */
function useCandidates() {
  server.use(
    http.get(
      `${apiBaseUrl}/api/admin/generations/:generationId/team-member-candidates`,
      ({ params }) =>
        HttpResponse.json(
          params.generationId === '33'
            ? [
                candidate(1, '회원 하나'),
                candidate(2, '회원 둘'),
                candidate(3, '유예 회원', null),
                candidate(4, '운영 회원', 'ACTIVE_STAFF'),
              ]
            : [candidate(2, '회원 둘', 'OB'), candidate(5, '회원 다섯')],
        ),
    ),
  );
}

function renderDialog() {
  const onClose = vi.fn<() => void>();
  render(
    <QueryClientProvider client={createAdminQueryClient()}>
      <Snackbar.RootProvider>
        <OverlayProvider>
          <GatheringCreateDialog
            generations={GENERATIONS}
            currentGenerationId={33}
            onClose={onClose}
          />
        </OverlayProvider>
        <Snackbar.Region>
          <Snackbar.Renderer />
        </Snackbar.Region>
      </Snackbar.RootProvider>
    </QueryClientProvider>,
  );

  return onClose;
}

function getErrors(change: Partial<ReturnType<typeof gatheringFormDefaults>>) {
  const member = { name: '회원', position: null };
  const result = gatheringFormSchema.safeParse({
    ...gatheringFormDefaults(1),
    title: '소모임',
    image: [IMAGE],
    startDate: '2026-12-21',
    endDate: '2027-02-20',
    leader: [{ ...member, id: 1 }],
    members: [{ ...member, id: 2 }],
    ...change,
  });

  return result.success ? [] : result.error.issues.map(({ message }) => message);
}

function getImageInput() {
  const input = document.querySelector<HTMLInputElement>('input[type="file"]');

  if (!input) {
    throw new Error('대표 이미지 입력이 없습니다.');
  }

  return input;
}

async function pickMember(user: User, label: '모임장' | '멤버', name: string) {
  await user.type(screen.getByRole('searchbox', { name: new RegExp(`^${label}`) }), name);
  await user.click(
    within(await screen.findByRole('list', { name: `${label} 검색 결과` })).getByRole('button', {
      name: new RegExp(name),
    }),
  );
}

async function fillForm(user: User) {
  await user.type(screen.getByRole('textbox', { name: /소모임 이름/ }), ' 스터디 ');
  await user.upload(getImageInput(), IMAGE);

  for (const label of ['활동 시작', '활동 종료']) {
    await user.click(screen.getByRole('button', { name: `${label}, 선택` }));
    await user.click(await screen.findByRole('button', { name: '확인' }));
  }

  await pickMember(user, '모임장', '유예 회원');
  await pickMember(user, '멤버', '회원 하나');
}

it('빈 채로 저장하면 필수 입력마다 안내하고 첫 오류로 이동한다', async () => {
  const user = userEvent.setup();
  renderDialog();

  await user.click(screen.getByRole('button', { name: '저장' }));

  for (const message of [
    '소모임 이름을 입력해 주세요.',
    '대표 이미지를 추가해 주세요.',
    '활동 시작일을 선택해 주세요.',
    '활동 종료일을 선택해 주세요.',
    '모임장을 골라 주세요.',
    '멤버를 1명 이상 추가해 주세요.',
  ]) {
    expect(screen.getByText(message)).toBeVisible();
  }

  const title = screen.getByRole('textbox', { name: /소모임 이름/ });
  await waitFor(() => expect(title).toHaveFocus());
  await user.type(title, '스터디');
  expect(screen.queryByText('소모임 이름을 입력해 주세요.')).not.toBeInTheDocument();

  await user.upload(getImageInput(), IMAGE);
  await user.click(screen.getByRole('button', { name: '저장' }));
  await waitFor(() =>
    expect(screen.getByRole('button', { name: '활동 시작, 선택' })).toHaveFocus(),
  );
});

it('모임장으로 고른 회원을 멤버에서 빼고 검색 결과에도 보여 주지 않는다', async () => {
  useCandidates();
  const user = userEvent.setup();
  renderDialog();

  await pickMember(user, '멤버', '회원 하나');
  expect(screen.getByRole('list', { name: '고른 멤버' })).toHaveTextContent('회원 하나 Web');

  await pickMember(user, '모임장', '회원 하나');
  expect(screen.getByRole('list', { name: '고른 모임장' })).toHaveTextContent('회원 하나');
  expect(screen.queryByRole('list', { name: '고른 멤버' })).not.toBeInTheDocument();

  await user.type(screen.getByRole('searchbox', { name: /^멤버/ }), '회원 하나');
  expect(screen.getByText('검색 결과가 없어요.')).toBeVisible();
});

it('이미지를 올린 뒤 입력한 값으로 소모임을 만들고 알린다', async () => {
  useCandidates();
  const uploads: (string | null)[] = [];
  const bodies: unknown[] = [];
  server.use(
    http.post(`${ENDPOINT}/thumbnail-images/presign`, async ({ request }) => {
      expect(await request.json()).toEqual({
        filename: 'cover.png',
        contentType: 'image/png',
        sizeBytes: 5,
        checksumSha256: 'YQXWzHavQAMl6U1YjOURvlv9u3O0N9xR7KQ5F9ekPj0=',
      });

      return HttpResponse.json({
        imageKey: 'gathering/thumbnails/1',
        uploadUrl: `${apiBaseUrl}/upload`,
        signedHeaders: { 'x-checksum': 'signed' },
        expiresAt: '2099-01-01T00:00:00Z',
      });
    }),
    http.put(`${apiBaseUrl}/upload`, ({ request }) => {
      uploads.push(request.headers.get('x-checksum'));

      return new HttpResponse();
    }),

    // 첫 저장은 실패시켜 다시 저장할 때 같은 이미지를 또 올리지 않는지 확인합니다.
    http.post(ENDPOINT, async ({ request }) => {
      bodies.push(await request.json());

      return bodies.length === 1
        ? HttpResponse.json({ code: 'GATHERING_UNAVAILABLE', message: '원문' }, { status: 503 })
        : HttpResponse.json(
            {
              gatheringId: 9,
              participationTarget: { generationIds: [33], memberCategories: ['PLAYER'] },
            },
            { status: 201 },
          );
    }),
  );
  const user = userEvent.setup();
  const onClose = renderDialog();
  await fillForm(user);

  await user.click(screen.getByRole('button', { name: '저장' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('목록에 이미 만들어졌는지');
  expect(onClose).not.toHaveBeenCalled();

  await user.click(screen.getByRole('button', { name: '저장' }));
  expect(await screen.findByText('소모임을 만들었어요.')).toBeVisible();
  expect(onClose).toHaveBeenCalledOnce();
  expect(uploads).toEqual(['signed']);
  expect(bodies[1]).toEqual({
    title: '스터디',
    description: null,
    openChatUrl: null,
    thumbnailReference: 'gathering/thumbnails/1',
    startDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
    endDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
    leaderUserId: 3,
    memberUserIds: [1],
    participationTarget: { generationIds: [33], memberCategories: ['PLAYER', 'ACTIVE_STAFF'] },
  });
});

it('참여 대상이 아닌 멤버나 기수를 넘는 종료일이 있으면 저장하지 않는다', async () => {
  useCandidates();
  let createCount = 0;
  server.use(
    http.get(`${apiBaseUrl}/api/admin/generations/33`, () =>
      HttpResponse.json({
        generationId: 33,
        generationNumber: 33,
        generationName: '33기',
        activityStartDate: '2000-01-01',
        activityEndDate: '2000-06-30',
        current: true,
      }),
    ),
    http.post(ENDPOINT, () => {
      createCount += 1;

      return new HttpResponse(null, { status: 500 });
    }),
  );
  const user = userEvent.setup();
  renderDialog();
  await fillForm(user);
  await pickMember(user, '멤버', '운영 회원');

  // 모달 안의 Select는 happy-dom에서 목록을 열지 못하므로 native fallback을 사용합니다.
  const [, categories] = document.querySelectorAll('form select');

  if (!categories) {
    throw new Error('회원 분류 선택의 native fallback을 찾을 수 없습니다.');
  }

  await user.deselectOptions(categories, 'ACTIVE_STAFF');

  expect(await screen.findByText('참여 대상이 아닌 멤버를 빼 주세요: 운영 회원')).toBeVisible();
  expect(screen.getByText('33기 활동 종료일(2000-06-30)까지 고를 수 있어요.')).toBeVisible();
  await user.click(screen.getByRole('button', { name: '저장' }));
  expect(createCount).toBe(0);
});

it('회원 목록을 불러오지 못하면 다시 시도할 수 있다', async () => {
  server.use(
    http.get(
      `${apiBaseUrl}/api/admin/generations/33/team-member-candidates`,
      () => new HttpResponse(null, { status: 503 }),
      { once: true },
    ),
  );
  const user = userEvent.setup();
  renderDialog();

  const leader = screen.getByRole('searchbox', { name: /^모임장/ });
  expect(await screen.findAllByText('회원 목록을 불러오지 못했어요.')).toHaveLength(2);
  await user.click(leader);
  await user.tab();
  expect(screen.getAllByRole('button', { name: '다시 시도' })).toContain(document.activeElement);
  await user.keyboard('{Enter}');
  await waitFor(() =>
    expect(screen.queryByText('회원 목록을 불러오지 못했어요.')).not.toBeInTheDocument(),
  );
  await pickMember(user, '멤버', '김민서');
  expect(screen.getByRole('list', { name: '고른 멤버' })).toHaveTextContent('김민서');
});

it.each<[Parameters<typeof getErrors>[0], string[]]>([
  [{}, []],
  [{ title: '가'.repeat(30) }, []],
  [{ title: '가'.repeat(31) }, ['소모임 이름은 30자까지 입력할 수 있어요.']],
  [{ title: '  ' }, ['소모임 이름을 입력해 주세요.']],
  [{ endDate: '2026-12-21' }, []],
  [{ endDate: '2026-12-20' }, ['활동 종료일은 시작일보다 빠를 수 없어요.']],
  [{ openChatUrl: 'https://open.kakao.com/o/example' }, []],
  [{ openChatUrl: 'open.kakao.com/o/example' }, ['https://로 시작하는 주소를 입력해 주세요.']],
  [{ image: [] }, ['대표 이미지를 추가해 주세요.']],
  [{ leader: [] }, ['모임장을 골라 주세요.']],
  [{ members: [] }, ['멤버를 1명 이상 추가해 주세요.']],
  [{ generationIds: [] }, ['기수를 하나 이상 골라 주세요.']],
  [{ memberCategories: [] }, ['회원 분류를 하나 이상 골라 주세요.']],
  [
    { title: '', endDate: '2026-12-20' },
    ['소모임 이름을 입력해 주세요.', '활동 종료일은 시작일보다 빠를 수 없어요.'],
  ],
])('%j 입력을 검사한다', (change, messages) => {
  expect(getErrors(change)).toEqual(messages);
});
