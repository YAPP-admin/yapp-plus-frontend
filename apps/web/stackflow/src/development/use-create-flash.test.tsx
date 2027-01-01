/** 사진 전송 결과에 따른 생성과 입력 오류 복구, 이전 계정의 응답 처리를 검증합니다. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, expect, it, vi } from 'vitest';
import { NativeAuthSessionProvider, nativeSessionQueryKey } from '@/features/auth';
import { apiBaseUrl, server } from '@/mocks/server';
import { holdResponse } from '@/shared/testing/hold-response';
import { useCreateFlash } from './use-create-flash';

const CREATE = `${apiBaseUrl}/api/impromptus`;
const RESERVE = `${CREATE}/thumbnail-images/presign`;
const PUT = 'https://storage.test/photo';
const SESSION = {
  userId: 1,
  sessionId: 'session',
  accessToken: 'test',
  tokenVersion: 1,
  expiresAt: 1,
};
const draft = {
  basic: {
    title: '운동',
    body: '산책',
    photo: { file: new File(['a'], 'a.jpg', { type: 'image/jpeg' }) },
  },
  schedule: {
    startsDate: '2099-01-02',
    startsTime: '10:00',
    timeUndecided: false,
    capacity: '4',
    recruitmentDeadlineDate: '2099-01-02',
    recruitmentDeadlineTime: '10:00',
    openChatUrl: '',
  },
};
function reservation() {
  return HttpResponse.json({
    reference: 'cover',
    uploadUrl: PUT,
    uploadHeaders: {},
    uploadExpiresAt: new Date(Date.now() + 300000).toISOString(),
    reservationExpiresAt: new Date(Date.now() + 3600000).toISOString(),
  });
}

function mount() {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('YAPPPlusWebView');
  const client = new QueryClient();
  const created = vi.fn<(id: string) => void>();
  client.setQueryData(nativeSessionQueryKey, { status: 'SIGNED_IN', session: SESSION });
  const { result } = renderHook(() => useCreateFlash(true, created), {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>
        <NativeAuthSessionProvider>{children}</NativeAuthSessionProvider>
      </QueryClientProvider>
    ),
  });
  const submit = () => act(() => result.current.onSubmit?.(draft));

  return { client, result, submit, created };
}

afterEach(() => vi.restoreAllMocks());

it('전송 실패 때 생성을 막고 입력 오류 뒤 같은 사진으로 다시 제출한다', async () => {
  const put = vi.fn<() => Response>(() => new HttpResponse(null));
  const create = vi.fn<() => Response>(() => HttpResponse.json({ id: 7 }, { status: 201 }));
  server.use(
    http.post(RESERVE, () => reservation()),
    http.put(PUT, put.mockReturnValueOnce(new HttpResponse(null, { status: 403 }))),
    http.post(CREATE, create.mockReturnValueOnce(HttpResponse.json({}, { status: 400 }))),
  );
  const { result, submit, created } = mount();

  submit();
  await waitFor(() => expect(result.current.error).toContain('업로드'));
  expect(create).not.toHaveBeenCalled();

  submit();
  await waitFor(() => expect(result.current.error).toContain('입력'));
  expect(put).toHaveBeenCalledTimes(2);

  submit();
  await waitFor(() => expect(created).toHaveBeenCalledExactlyOnceWith('7'));
  expect(put).toHaveBeenCalledTimes(2);
});

it('생성 응답의 ID가 없으면 재등록과 상세 이동을 차단한다', async () => {
  server.use(
    http.post(RESERVE, () => reservation()),
    http.put(PUT, () => new HttpResponse(null)),
    http.post(CREATE, () => HttpResponse.json({}, { status: 201 })),
  );
  const { result, submit, created } = mount();
  submit();
  await waitFor(() => expect(result.current.onSubmit).toBeUndefined());
  expect(result.current.error).toContain('생성 결과');
  expect(created).not.toHaveBeenCalled();
});

it('번개 생성 요청 중 세션이 바뀌면 이전 계정의 상세로 이동하지 않는다', async () => {
  const gate = holdResponse();
  let signal: AbortSignal | undefined;
  server.use(
    http.post(RESERVE, () => reservation()),
    http.put(PUT, () => new HttpResponse(null)),
    http.post(CREATE, async ({ request }) => {
      signal = request.signal;
      await gate.ready;

      return HttpResponse.json({ id: 7 }, { status: 201 });
    }),
  );
  const { client, submit, created } = mount();
  submit();
  await waitFor(() => expect(signal?.aborted).toBe(false));
  act(() => {
    client.setQueryData(nativeSessionQueryKey, {
      status: 'SIGNED_IN',
      session: { ...SESSION, sessionId: 'next' },
    });
  });
  await waitFor(() => expect(signal?.aborted).toBe(true));
  gate.release();
  await waitFor(() => expect(client.isMutating()).toBe(0));
  expect(created).not.toHaveBeenCalled();
});
