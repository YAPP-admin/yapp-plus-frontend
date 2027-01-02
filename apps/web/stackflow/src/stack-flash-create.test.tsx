/** 실제 번개 생성 폼에서 대표 사진을 전송하고 서버 상세와 모임 목록으로 복귀하는 흐름을 검증합니다. */
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { detailQueryKey, participantsQueryKey } from '@yapp-plus/api/generated';
import { http, HttpResponse } from 'msw';
import { expect, it, vi } from 'vitest';
import { apiBaseUrl, server } from '@/mocks/server';
import { holdResponse } from '@/shared/testing/hold-response';
import { renderStack, waitForTopHeading } from './stack-test-utils';

const endpoint = `${apiBaseUrl}/api/impromptus`;
const uploadUrl = 'https://storage.test/flash-cover';
const checksum = 'P6QFqDAazjTRHPRKgWCAuPDkmkj70Ei4rvFUOoxYvbY=';
const today = '2026-12-14';
const tomorrow = '2026-12-15';

async function fillForm(user: ReturnType<typeof userEvent.setup>) {
  const form = within(await screen.findByRole('form', { name: '번개 만들기' }, { timeout: 10000 }));
  expect(location.pathname).toBe('/impromptus/new');
  await user.type(form.getByRole('textbox', { name: '번개 이름' }), '저녁 산책');
  await user.type(form.getByRole('textbox', { name: '내용' }), '공원에서 만나요');
  await user.upload(
    form.getByLabelText('대표 사진 선택'),
    new File(['cover'], 'cover.png', { type: 'image/png' }),
  );

  async function confirm() {
    const button = await screen.findByRole('button', { name: '확인' });
    button.focus();
    await user.keyboard('{Enter}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  }

  await user.click(form.getByRole('button', { name: /번개 날짜 선택/ }));
  (await screen.findByRole('button', { name: '2026년 12월 15일 화요일' })).focus();
  await user.keyboard('{Enter}');
  await confirm();
  await user.click(form.getByRole('checkbox', { name: '나중에 정할게요' }));
  await user.click(form.getByRole('button', { name: /모집 마감 날짜 선택/ }));
  await confirm();
  await user.click(form.getByRole('button', { name: /모집 마감 시간 선택/ }));
  const period = await screen.findByRole('spinbutton', { name: '오전/오후' });
  period.focus();
  await user.keyboard('{ArrowDown}');
  await waitFor(() => expect(period).toHaveValue(1));
  await confirm();
  await user.type(form.getByRole('textbox', { name: '최대 인원' }), '7');
  await user.click(form.getByRole('textbox', { name: /오픈카톡 링크/ }));
  await user.paste('https://open.kakao.com/o/example');
  await user.dblClick(form.getByRole('button', { name: '번개 만들기' }));
}

it('번개를 한 번 만들고 상세에서 기존 필터로 돌아오면 생성한 번개가 표시된다', async () => {
  // Stackflow 전환 중 시계가 멈추지 않도록 한국 기준 날짜만 맞춥니다.
  const now = Date.now;
  const offset = Date.parse(`${today}T09:00:00+09:00`) - now();
  vi.spyOn(Date, 'now').mockImplementation(() => now() + offset);
  const user = userEvent.setup();
  const requests: unknown[] = [];
  const refreshed: (string | null)[] = [];
  const gate = holdResponse();
  const flash = {
    title: '저녁 산책',
    body: '공원에서 만나요',
    startsDate: tomorrow,
    startsTime: null,
    capacity: 7,
    openChatUrl: 'https://open.kakao.com/o/example',
  };
  const detail = {
    ...flash,
    id: 7,
    type: 'IMPROMPTU',
    participantCount: 1,
    recruitmentStatus: 'RECRUITING',
    thumbnailUrl: null,
  };
  let created = false;
  server.use(
    http.get(`${apiBaseUrl}/api/gatherings`, ({ request }) => {
      const filter = new URL(request.url).searchParams.get('filter');

      if (created) {
        refreshed.push(filter);
      }

      const old = {
        ...detail,
        id: 5,
        startsDate: tomorrow,
        title: filter === 'ALL' ? '전체 산책' : '기존 산책',
      };

      return HttpResponse.json({ items: created ? [detail, old] : [old], nextCursor: null });
    }),
    http.post(`${endpoint}/thumbnail-images/presign`, async ({ request }) => {
      requests.push(await request.json());
      await gate.ready;

      return HttpResponse.json({
        reference: 'cover-ref',
        uploadUrl,
        uploadHeaders: { 'Content-Type': 'image/png', 'x-amz-checksum-sha256': checksum },
        uploadExpiresAt: new Date(Date.now() + 300000).toISOString(),
        reservationExpiresAt: new Date(Date.now() + 3600000).toISOString(),
      });
    }),
    http.put(uploadUrl, async ({ request }) => {
      requests.push({
        body: await request.text(),
        signed: request.headers.get('x-amz-checksum-sha256'),
        auth: request.headers.get('authorization'),
      });

      return new HttpResponse(null);
    }),
    http.post(endpoint, async ({ request }) => {
      requests.push(await request.json());
      created = true;

      return HttpResponse.json({ id: 7 }, { status: 201 });
    }),
    http.get(`${endpoint}/7`, () => HttpResponse.json(detail)),
    http.get(`${endpoint}/7/participants`, () =>
      HttpResponse.json({ participants: [{ name: '산책자', isHost: true, isMe: true }] }),
    ),
  );
  window.history.replaceState({}, '', '/dining?tab=moim');
  const { queryClient } = renderStack({ native: true, staleTime: 30000 });
  await screen.findByRole('button', { name: /전체 산책/ }, { timeout: 10000 });
  await user.click(screen.getByRole('radio', { name: '번개' }));
  await screen.findByRole('button', { name: /기존 산책/ });
  await user.click(await screen.findByRole('button', { name: '번개 만들기' }));
  await fillForm(user);
  await waitFor(() => expect(requests).toHaveLength(1));
  queryClient.setQueryData(detailQueryKey({ path: { impromptuId: '7' } }), {
    title: '기존 상세',
  });
  queryClient.setQueryData(participantsQueryKey({ path: { id: '7' } }), { participants: [] });
  gate.release();
  const article = within(await waitForTopHeading(flash.title));
  expect(requests).toEqual([
    { contentType: 'image/png', sizeBytes: 5, checksumSha256: checksum },
    { body: 'cover', signed: checksum, auth: null },
    {
      ...flash,
      thumbnailReference: 'cover-ref',
      recruitmentDeadlineDate: today,
      recruitmentDeadlineTime: '12:00',
    },
  ]);
  expect(location.pathname).toBe('/impromptus/7');
  expect(await article.findByRole('listitem')).toHaveTextContent(/산책자.*방장나/);
  await user.click(article.getByRole('button', { name: '뒤로가기' }));
  expect(await screen.findByRole('radio', { name: '번개' })).toBeChecked();
  expect(location.pathname + location.search).toBe('/dining?tab=moim');
  expect(await screen.findByRole('button', { name: /저녁 산책/ })).toBeVisible();
  await user.click(screen.getByRole('radio', { name: '전체' }));
  await waitFor(() => expect(refreshed).toEqual(['IMPROMPTU', 'ALL']));
  expect(await screen.findByRole('button', { name: /저녁 산책/ })).toBeVisible();
}, 20000);
