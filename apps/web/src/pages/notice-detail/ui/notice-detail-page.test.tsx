/** 공지 상세의 실제 조회·오류 복구·읽기 전용 동작을 검증한다. */
import { Suspense, useState } from 'react';
import { pullToRefresh } from '@/shared/testing/pull-to-refresh';
import { LocalErrorBoundary } from '@/shared/ui/local-error-boundary';
import { NoticeDetailLoading } from './notice-detail-loading';
import { NoticeDetailError } from './notice-detail-error';
import { QueryClientProvider } from '@tanstack/react-query';
import { createAppQueryClient } from '@/app/providers';
import { NativeAuthSessionProvider } from '@/features/auth';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { apiBaseUrl, server } from '../../../mocks/server';
import { memberNoticeDetailFixture } from '../../../mocks/member-notice-handlers';
import { memberNoticeDetailQueryOptions } from '../model/notice-detail-query';
import { NoticeDetailPage } from './notice-detail-page';
import { configureAnalyticsCapture, type AnalyticsEvent } from '@/shared/lib/analytics/capture';

vi.mock('../model/use-notice-image-viewer', () => ({
  useNoticeImageViewer: () => {
    const [imageId, setImageId] = useState<string | null>(null);

    return { imageId, onSelect: setImageId, onClose: () => setImageId(null) };
  },
}));

const navigation = vi.hoisted(() => ({ isRoot: true, pop: vi.fn<() => void>() }));
vi.mock('@stackflow/react', () => ({
  useFlow: () => navigation,
  useActivity: () => ({ isRoot: navigation.isRoot }),
}));

beforeEach(() => {
  vi.stubEnv('VITE_API_MOCKING', 'true');
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

function renderPage(noticeId = '2') {
  const client = createAppQueryClient();
  const rendered = render(
    <QueryClientProvider client={client}>
      <NativeAuthSessionProvider>
        <LocalErrorBoundary
          fallbackRender={({ resetErrorBoundary }) => (
            <NoticeDetailError onRetry={resetErrorBoundary} />
          )}
        >
          <Suspense fallback={<NoticeDetailLoading />}>
            <NoticeDetailPage noticeId={noticeId} />
          </Suspense>
        </LocalErrorBoundary>
      </NativeAuthSessionProvider>
    </QueryClientProvider>,
  );

  return { client, ...rendered };
}

it('헤더를 제외한 본문에서만 공지를 새로고침한다', async () => {
  const { client } = renderPage();
  const title = await screen.findByRole('heading', { name: '사용자 테스트 결과 제출' });
  const invalidate = vi.spyOn(client, 'invalidateQueries');
  pullToRefresh(screen.getByRole('button', { name: '뒤로가기' }));
  expect(invalidate).not.toHaveBeenCalled();
  pullToRefresh(title);
  expect(invalidate).toHaveBeenCalledOnce();
  await waitFor(() => expect(client.isFetching()).toBe(0));
});

it('API 공지의 Markdown·제출 안내·첨부 이미지를 표시한다', async () => {
  // fixture 마감일의 하루 전으로 고정해 실제 날짜에 따라 D-day가 바뀌지 않게 합니다.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-08T03:00:00Z'));
  renderPage();

  expect(
    await screen.findByRole('heading', { level: 1, name: '사용자 테스트 결과 제출' }),
  ).toBeVisible();
  expect(screen.getByText('D-1')).toBeVisible();
  expect(screen.getByText('WEB, ANDROID')).toBeVisible();
  expect(screen.getByRole('link', { name: /제출 페이지/ })).toHaveAttribute(
    'href',
    'https://example.com/submissions',
  );
  expect(screen.getByRole('heading', { level: 2, name: '제출 안내' })).toBeVisible();

  // DOM 테스트 환경은 이미지 파일을 로드하지 않으므로 브라우저의 load 이벤트를 전달한다.
  fireEvent.load(screen.getByAltText('assignment-guide.png'));
  expect(screen.getByRole('img', { name: 'assignment-guide.png' })).toHaveAttribute(
    'src',
    'https://images.example.com/notice-1.png',
  );
  expect(screen.queryByRole('heading', { name: '첨부 이미지' })).not.toBeInTheDocument();
  expect(screen.queryByText('assignment-guide.png')).not.toBeInTheDocument();
  expect(screen.queryByText('image/png')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: '확인했어요' })).toBeEnabled();
});

it('첨부 이미지가 없으면 이미지 영역을 표시하지 않는다', async () => {
  server.use(
    http.get(`${apiBaseUrl}/api/posts/2`, () =>
      HttpResponse.json({ ...memberNoticeDetailFixture, images: [] }),
    ),
  );
  renderPage();

  await screen.findByRole('heading', { level: 1, name: '사용자 테스트 결과 제출' });
  expect(screen.queryByRole('region', { name: '첨부 이미지' })).not.toBeInTheDocument();
});

it('여러 첨부 이미지는 서버 응답 순서와 대체 텍스트를 유지한다', async () => {
  const images = ['두 번째 안내.png', '첫 번째 안내.png', '마지막 안내.png'].map(
    (filename, index) => ({
      ...memberNoticeDetailFixture.images[0],
      imageKey: `image-${index}`,
      filename,
      displayOrder: index + 1,
      readUrl: `https://images.example.com/image-${index}.png`,
    }),
  );
  server.use(
    http.get(`${apiBaseUrl}/api/posts/2`, () =>
      HttpResponse.json({ ...memberNoticeDetailFixture, images }),
    ),
  );
  renderPage();

  const attachments = await screen.findByRole('region', { name: '첨부 이미지' });
  images.forEach((image) => fireEvent.load(within(attachments).getByAltText(image.filename)));
  expect(
    within(attachments)
      .getAllByRole('img')
      .map((image) => image.getAttribute('alt')),
  ).toEqual(images.map((image) => image.filename));
  expect(within(attachments).queryAllByText('image/png')).toHaveLength(0);
});

it('읽음 저장 성공 뒤 서버 읽음 상태를 다시 조회하고 인원 수를 임의로 늘리지 않는다', async () => {
  const user = userEvent.setup();
  const requestSpy = vi.fn<() => void>();
  const capture = vi.fn<(event: AnalyticsEvent) => void>();
  let read = false;
  server.use(
    http.get(`${apiBaseUrl}/api/posts/2`, () =>
      HttpResponse.json({ ...memberNoticeDetailFixture, read }),
    ),
    http.put(`${apiBaseUrl}/api/posts/2/read`, () => {
      requestSpy();
      read = true;

      return new HttpResponse(null, { status: 204 });
    }),
  );
  const { client } = renderPage();
  configureAnalyticsCapture(client, capture);

  await user.click(await screen.findByRole('button', { name: '확인했어요' }));

  await waitFor(() => expect(requestSpy).toHaveBeenCalledTimes(1));
  const button = await screen.findByRole('button', { name: '확인했어요' });
  expect(button).toBeEnabled();
  expect(screen.getByText('지금까지 13명이 확인했어요!')).toBeVisible();
  expect(capture).toHaveBeenCalledWith(expect.objectContaining({ name: 'notice_read_confirmed' }));
  capture.mockClear();

  await user.click(button);
  await user.keyboard('{Enter} ');

  expect(requestSpy).toHaveBeenCalledTimes(1);
  expect(capture).not.toHaveBeenCalled();
});

it('저장 중 연속 클릭해도 읽음 PUT 요청은 한 번만 보낸다', async () => {
  const user = userEvent.setup();
  let requestCount = 0;
  let releaseResponse!: () => void;
  const response = new Promise<void>((resolve) => {
    releaseResponse = resolve;
  });
  server.use(
    http.put(`${apiBaseUrl}/api/posts/2/read`, async () => {
      requestCount += 1;
      await response;

      return new HttpResponse(null, { status: 204 });
    }),
  );
  renderPage();

  const button = await screen.findByRole('button', { name: '확인했어요' });

  try {
    await user.click(button);
    await waitFor(() => expect(requestCount).toBe(1));
    expect(button).toBeDisabled();
    await user.click(button);
    expect(requestCount).toBe(1);
  } finally {
    releaseResponse();
  }
  await waitFor(() => expect(button).toHaveTextContent('확인했어요'));
});

it('이미 읽은 공지는 완료 버튼을 활성 상태로 표시하고 재입력해도 PUT과 분석 이벤트를 보내지 않는다', async () => {
  const user = userEvent.setup();
  const requestSpy = vi.fn<() => void>();
  const capture = vi.fn<(event: AnalyticsEvent) => void>();
  server.use(
    http.get(`${apiBaseUrl}/api/posts/2`, () =>
      HttpResponse.json({ ...memberNoticeDetailFixture, read: true }),
    ),
    http.put(`${apiBaseUrl}/api/posts/2/read`, () => {
      requestSpy();

      return new HttpResponse(null, { status: 204 });
    }),
  );
  const { client } = renderPage();
  configureAnalyticsCapture(client, capture);

  const button = await screen.findByRole('button', { name: '확인했어요' });
  expect(button).toBeEnabled();
  capture.mockClear();
  await user.click(button);
  await user.keyboard('{Enter} ');
  expect(requestSpy).not.toHaveBeenCalled();
  expect(capture).not.toHaveBeenCalled();
});

it('오프라인에서는 확인 버튼을 비활성화하고 읽음 PUT을 예약하지 않는다', async () => {
  const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
  const requestSpy = vi.fn<() => void>();
  server.use(
    http.put(`${apiBaseUrl}/api/posts/2/read`, () => {
      requestSpy();

      return new HttpResponse(null, { status: 204 });
    }),
  );
  renderPage();

  expect(await screen.findByRole('button', { name: '확인했어요' })).toBeDisabled();
  expect(requestSpy).not.toHaveBeenCalled();
  online.mockRestore();
});

it('읽음 저장 실패는 기존 공지를 유지하고 사용자가 다시 시도할 수 있게 한다', async () => {
  const user = userEvent.setup();
  server.use(
    http.get(`${apiBaseUrl}/api/posts/2`, () => HttpResponse.json(memberNoticeDetailFixture)),
    http.put(`${apiBaseUrl}/api/posts/2/read`, () =>
      HttpResponse.json({ code: 'FAILED' }, { status: 503 }),
    ),
  );
  renderPage();

  await user.click(await screen.findByRole('button', { name: '확인했어요' }));

  expect(await screen.findByRole('alert')).toHaveTextContent('확인 저장에 실패했어요.');
  expect(screen.getByRole('button', { name: '확인했어요' })).toBeEnabled();
  expect(screen.getByText('지금까지 13명이 확인했어요!')).toBeVisible();
});

it('읽음 PUT 응답이 유실되면 낙관적 상태를 복원하고 재시도를 허용한다', async () => {
  const user = userEvent.setup();
  server.use(http.put(`${apiBaseUrl}/api/posts/2/read`, () => HttpResponse.error()));
  renderPage();

  await user.click(await screen.findByRole('button', { name: '확인했어요' }));

  expect(await screen.findByRole('alert')).toHaveTextContent('확인 저장에 실패했어요.');
  expect(screen.getByRole('button', { name: '확인했어요' })).toBeEnabled();
});

it('읽음 저장 뒤 상세 재조회가 실패해도 확인 상태와 본문을 유지한다', async () => {
  const user = userEvent.setup();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  let detailRequests = 0;
  server.use(
    http.get(`${apiBaseUrl}/api/posts/2`, () => {
      detailRequests += 1;

      return detailRequests === 1
        ? HttpResponse.json(memberNoticeDetailFixture)
        : HttpResponse.json({ code: 'FAILED' }, { status: 503 });
    }),
  );
  renderPage();

  await user.click(await screen.findByRole('button', { name: '확인했어요' }));

  await waitFor(() => expect(detailRequests).toBe(2));
  expect(screen.getByRole('button', { name: '확인했어요' })).toBeEnabled();
  expect(screen.getByText('기한 안에 과제를 제출해 주세요.')).toBeVisible();
});

it('일반 재조회 실패는 기존 상세를 유지하고 다음 갱신으로 복구한다', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const { client } = renderPage();
  const url = `${apiBaseUrl}/api/posts/2`;

  await screen.findByRole('heading', { level: 1, name: '사용자 테스트 결과 제출' });
  server.use(http.get(url, () => HttpResponse.json({ code: 'FAILED' }, { status: 503 })));
  await act(() =>
    client.invalidateQueries({ queryKey: memberNoticeDetailQueryOptions(2).queryKey }),
  );

  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: '뒤로가기' })).toBeVisible();
  expect(screen.getByRole('heading', { level: 1, name: '사용자 테스트 결과 제출' })).toBeVisible();

  server.use(http.get(url, () => HttpResponse.json(memberNoticeDetailFixture)));
  await act(() =>
    client.invalidateQueries({ queryKey: memberNoticeDetailQueryOptions(2).queryKey }),
  );
  expect(
    await screen.findByRole('heading', { level: 1, name: '사용자 테스트 결과 제출' }),
  ).toBeVisible();
});

it('첨부 이미지 로드 실패 시 대체 안내를 표시한다', async () => {
  renderPage();
  const image = await screen.findByAltText('assignment-guide.png');

  // 실제 이미지 요청 실패는 userEvent로 만들 수 없어 error 이벤트를 전달한다.
  fireEvent.error(image);

  expect(screen.getByText('이미지를 표시하지 못했어요.')).toBeVisible();
});

it('초기 조회 실패 후 오류 경계의 재시도로 상세를 복구한다', async () => {
  const user = userEvent.setup();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const url = `${apiBaseUrl}/api/posts/2`;
  server.use(http.get(url, () => HttpResponse.json({ code: 'FAILED' }, { status: 500 })));
  renderPage();

  expect(await screen.findByRole('alert')).toHaveTextContent('앗, 오류가 발생했어요!');
  server.use(http.get(url, () => HttpResponse.json(memberNoticeDetailFixture)));
  await user.click(screen.getByRole('button', { name: '다시 시도' }));

  expect(
    await screen.findByRole('heading', { level: 1, name: '사용자 테스트 결과 제출' }),
  ).toBeVisible();
});

it('존재하지 않는 공지의 404 응답을 상세 오류 경계로 표시한다', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  renderPage('999');

  expect(await screen.findByRole('alert')).toHaveTextContent('앗, 오류가 발생했어요!');
});

it('잘못된 ID는 네트워크 요청 없이 오류 콘텐츠를 표시한다', async () => {
  const fetchSpy = vi.spyOn(globalThis, 'fetch');
  renderPage('invalid');

  expect(
    await screen.findByRole('heading', { level: 1, name: '앗, 오류가 발생했어요!' }),
  ).toBeVisible();
  expect(fetchSpy).not.toHaveBeenCalled();
});

it('본문과 첨부 이미지를 순서대로 하나의 전체보기에서 탐색한다', async () => {
  const user = userEvent.setup();
  server.use(
    http.get(`${apiBaseUrl}/api/posts/2`, () =>
      HttpResponse.json({
        ...memberNoticeDetailFixture,
        contentMarkdown: '![본문 사진](https://example.com/body.png)',
      }),
    ),
  );
  renderPage();
  await user.click(await screen.findByRole('button', { name: '본문 사진 전체보기' }));
  const dialog = await screen.findByRole('dialog', { name: '이미지 전체보기' });
  expect(within(dialog).getByText('1 / 2')).toBeVisible();
  expect(within(dialog).getByRole('img', { name: '본문 사진', hidden: true })).toHaveAttribute(
    'src',
    'https://example.com/body.png',
  );
  await user.click(within(dialog).getByRole('button', { name: '다음 사진' }));
  expect(within(dialog).getByText('2 / 2')).toBeVisible();
  expect(
    within(dialog).getByRole('img', { name: 'assignment-guide.png', hidden: true }),
  ).toHaveAttribute('src', 'https://images.example.com/notice-1.png');
  await user.click(within(dialog).getByRole('button', { name: '전체보기 뒤로가기' }));
  await waitFor(() =>
    expect(screen.queryByRole('dialog', { name: '이미지 전체보기' })).not.toBeInTheDocument(),
  );
});

it('첨부 키가 본문 접두사와 같아도 본문과 첨부를 구분한다', async () => {
  const user = userEvent.setup();
  const image = memberNoticeDetailFixture.images[0];

  if (!image) {
    throw new Error('첨부 이미지 fixture가 필요합니다.');
  }
  server.use(
    http.get(`${apiBaseUrl}/api/posts/2`, () =>
      HttpResponse.json({
        ...memberNoticeDetailFixture,
        contentMarkdown: '![본문 사진](https://example.com/body.png)',
        images: [{ ...image, imageKey: 'notice-body:0' }],
      }),
    ),
  );
  renderPage();
  await user.click(await screen.findByRole('button', { name: '본문 사진 전체보기' }));
  const dialog = await screen.findByRole('dialog', { name: '이미지 전체보기' });
  expect(within(dialog).getByText('1 / 2')).toBeVisible();
  await user.click(within(dialog).getByRole('button', { name: '다음 사진' }));
  expect(within(dialog).getByText('2 / 2')).toBeVisible();
});
