/** 주차 인증 글의 표시, 대표 글이 없는 경우와 사진·조회 복구를 검증합니다. */
import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { AdminGatheringCertificationDetailResponse } from '@yapp-plus/api/generated';
import { http, HttpResponse } from 'msw';
import { expect, it, vi } from 'vitest';
import { apiBaseUrl, server } from '~/mocks/server';
import { createAdminQueryClient } from '~/query-client';
import { CertificationPanel } from './certification-panel';

const ENDPOINT = `${apiBaseUrl}/api/admin/gatherings/:gatheringId/certification-status/:weekNumber`;
const POST = {
  id: 1,
  authorName: '인증 회원',
  createdAt: '2026-12-19T13:10:00Z',
  body: '정리했어요.',
  photoUrls: ['https://photo.test/b.jpg', 'https://photo.test/a.jpg'],
  likeCount: 4,
  commentCount: 1,
  comments: [{ id: 1, authorName: null, body: '좋아요' }],
};
const DETAIL: AdminGatheringCertificationDetailResponse = {
  gatheringId: 1,
  title: '첫 번째 소모임',
  weekNumber: 3,
  startsAt: '2026-12-13T15:00:00Z',
  endsAt: '2026-12-20T15:00:00Z',
  status: 'COMPLETED',
  representativePost: POST,
};

function renderPanel() {
  const user = userEvent.setup();
  const onClose = vi.fn<() => void>();
  render(
    <QueryClientProvider client={createAdminQueryClient()}>
      <CertificationPanel
        gatheringId="1"
        gatheringTitle="첫 번째 소모임"
        week={3}
        onClose={onClose}
      />
    </QueryClientProvider>,
  );

  return { user, onClose };
}

it('대표 글과 사진 순서, 반응 수와 댓글을 읽기 전용으로 표시한다', async () => {
  server.use(http.get(ENDPOINT, () => HttpResponse.json(DETAIL)));
  const { user, onClose } = renderPanel();

  const panel = await screen.findByRole('dialog', { name: '3주차 인증 · 인증 회원' });
  expect(
    within(panel)
      .getAllByRole('img')
      .map((image) => image.getAttribute('src')),
  ).toEqual(POST.photoUrls);
  expect(within(panel).getByText('정리했어요.')).toBeVisible();
  expect(within(panel).getByText('12.19 22:10 작성 · 좋아요 4 · 댓글 1')).toBeVisible();
  expect(within(panel).getByRole('row', { name: '좋아요 탈퇴 사용자' })).toBeVisible();
  expect(within(panel).queryByText(/최근 댓글/)).not.toBeInTheDocument();
  expect(within(panel).getAllByRole('button')).toHaveLength(1);

  await user.click(within(panel).getByRole('button', { name: '인증 글 닫기' }));
  expect(onClose).toHaveBeenCalledOnce();
});

it('본문이 없는 글과 일부만 받은 댓글을 구분해 표시한다', async () => {
  server.use(
    http.get(ENDPOINT, () =>
      HttpResponse.json({
        ...DETAIL,
        representativePost: { ...POST, body: null, commentCount: 25 },
      }),
    ),
  );
  renderPanel();

  expect(await screen.findByText(/댓글 25/)).toBeVisible();
  expect(screen.getByText('최근 댓글 1개만 보여요.')).toBeVisible();
  expect(screen.queryByText('null')).not.toBeInTheDocument();
});

it('목록 조회 후 글이 삭제되면 오류가 아닌 빈 상태를 표시한다', async () => {
  server.use(http.get(ENDPOINT, () => HttpResponse.json({ ...DETAIL, representativePost: null })));
  renderPanel();

  expect(await screen.findByText('이 주차에 남아 있는 인증 글이 없어요.')).toBeVisible();
  expect(screen.getByRole('dialog', { name: '3주차 인증' })).toBeVisible();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

it('조회에 실패하면 패널 안에서 다시 시도한다', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  server.use(
    http.get(ENDPOINT, () => new HttpResponse(null, { status: 503 }), { once: true }),
    http.get(ENDPOINT, () => HttpResponse.json(DETAIL)),
  );
  const { user } = renderPanel();

  expect(await screen.findByRole('alert')).toHaveTextContent('인증 글을 불러오지 못했어요.');
  await user.click(screen.getByRole('button', { name: '다시 시도' }));

  expect(await screen.findByText('정리했어요.')).toBeVisible();
});

it('만료된 사진은 글을 다시 조회해 새 주소로 표시한다', async () => {
  const renewed = { ...POST, photoUrls: ['https://photo.test/new.jpg'] };
  server.use(
    http.get(
      ENDPOINT,
      () =>
        HttpResponse.json({
          ...DETAIL,
          representativePost: { ...POST, photoUrls: ['https://photo.test/old.jpg'] },
        }),
      { once: true },
    ),
    http.get(ENDPOINT, () => HttpResponse.json({ ...DETAIL, representativePost: renewed })),
  );
  const { user } = renderPanel();

  fireEvent.error(await screen.findByRole('img', { name: '인증 사진 1' }));
  expect(screen.queryByRole('img')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: '사진 다시 불러오기' }));

  expect(await screen.findByRole('img', { name: '인증 사진 1' })).toHaveAttribute(
    'src',
    'https://photo.test/new.jpg',
  );
});
