/** 실제 인증 Provider와 생성 SDK를 통해 글을 만들기 전의 예약·전송과 작성 세션 격리를 확인합니다. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { fakeGatheringPhotoReservationResponse } from '@yapp-plus/api/generated/faker';
import { http, HttpResponse } from 'msw';
import { afterEach, expect, it, vi } from 'vitest';
import { NativeAuthSessionProvider, nativeSessionQueryKey } from '@/features/auth';
import type { MoimPostPhoto } from '@/features/moim-post-editor';
import { apiBaseUrl, server } from '@/mocks/server';
import { useStudyCertCreationPhotoUpload } from './use-study-cert-creation-photo-upload';

const RESERVE = `${apiBaseUrl}/api/gatherings/7/post-photo-uploads`;
const PUT = 'https://storage.test/:key';
const TARGET = { gatheringId: '7', canWrite: true };
const SESSION = {
  userId: 11,
  sessionId: 'session',
  accessToken: 'test',
  tokenVersion: 1,
  expiresAt: 1,
};

function photo(id: string): MoimPostPhoto {
  return { id, file: new File([id], id, { type: 'image/png' }), status: 'pending' };
}

function reservation(reference: string) {
  return HttpResponse.json(
    {
      ...fakeGatheringPhotoReservationResponse(),
      reference,
      uploadUrl: `https://storage.test/${reference}?X-Amz-Signature=private`,
      uploadHeaders: { 'Content-Type': 'image/png' },
      uploadExpiresAt: new Date(Date.now() + 300_000).toISOString(),
      reservationExpiresAt: new Date(Date.now() + 3_600_000).toISOString(),
    },
    { status: 201 },
  );
}

function mount(canWrite = true, signedIn = true) {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Safari YAPPPlusWebView');
  const client = new QueryClient();
  client.setQueryData(
    nativeSessionQueryKey,
    signedIn ? { status: 'SIGNED_IN', session: SESSION } : { status: 'SIGNED_OUT' },
  );
  const utils = renderHook(useStudyCertCreationPhotoUpload, {
    initialProps: { ...TARGET, canWrite },
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>
        <NativeAuthSessionProvider>{children}</NativeAuthSessionProvider>
      </QueryClientProvider>
    ),
  });

  return { ...utils, client };
}

afterEach(() => vi.restoreAllMocks());

it('신규 예약만 호출하고 실패·순서 변경·만료 후에도 유효한 성공분만 재사용한다', async () => {
  const unexpected = vi.fn<() => Response>(() => new HttpResponse(null, { status: 400 }));
  const uploads: string[] = [];
  let count = 0;
  server.use(
    http.post(RESERVE, async ({ request }) => {
      expect(request.headers.get('authorization')).toBe('Bearer test');
      expect(await request.json()).toEqual({
        contentType: 'image/png',
        sizeBytes: 1,
        checksumSha256: expect.any(String) as unknown,
      });

      return reservation(String(++count));
    }),
    http.post(`${apiBaseUrl}/api/gatherings/*`, unexpected),
    http.put(PUT, async ({ request, params }) => {
      expect(request.headers.has('authorization')).toBe(false);
      uploads.push(await request.text());

      return new HttpResponse(null, { status: params.key === '2' ? 403 : 200 });
    }),
  );
  const { result } = mount();
  const a = photo('a');
  const b = photo('b');
  const start = Date.now();
  await act(async () => {
    await expect(result.current.mutateAsync([a, b])).rejects.toThrow('다시 시도');
  });
  await waitFor(() =>
    expect(result.current.error?.message).toBe('사진을 업로드하지 못했어요. 다시 시도해 주세요.'),
  );
  vi.spyOn(Date, 'now').mockReturnValue(start + 310_000);
  await act(async () => {
    await expect(result.current.mutateAsync([b, a])).resolves.toEqual(['3', '1']);
  });
  await waitFor(() => expect(result.current.isPending).toBe(false));
  vi.spyOn(Date, 'now').mockReturnValue(start + 3_601_000);
  await act(async () => {
    await expect(result.current.mutateAsync([a, b])).resolves.toEqual(['4', '3']);
  });
  expect(uploads).toEqual(['a', 'b', 'b', 'a']);
  expect(unexpected).not.toHaveBeenCalled();
});

it.each([
  [false, true],
  [true, false],
])('작성 권한(%s)과 로그인(%s)이 모두 있어야 예약한다', async (canWrite, signedIn) => {
  const reserve = vi.fn<() => Response>(() => reservation('a'));
  server.use(http.post(RESERVE, reserve));
  const { result } = mount(canWrite, signedIn);
  await act(async () => {
    await expect(result.current.mutateAsync([photo('a')])).rejects.toThrow('권한');
  });
  expect(reserve).not.toHaveBeenCalled();
});

it.each(['작성 종료', '권한 회수', '세션 변경', '모임 변경'])(
  '%s 시 전송을 취소하고 다음 사진을 예약하지 않는다',
  async (action) => {
    const reserve = vi.fn<() => Response>(() => reservation('a'));
    let signal: AbortSignal | undefined;
    server.use(
      http.post(RESERVE, reserve),
      http.put(PUT, async ({ request }) => {
        signal = request.signal;
        await new Promise<void>((resolve) => {
          request.signal.addEventListener('abort', () => resolve(), { once: true });
        });

        return new HttpResponse();
      }),
    );
    const { result, rerender, unmount, client } = mount();
    const pending = result.current.mutateAsync([photo('a'), photo('b')]).catch(() => null);
    await waitFor(() => expect(signal?.aborted).toBe(false));

    if (action === '작성 종료') {
      unmount();
    } else if (action === '세션 변경') {
      act(() => {
        client.setQueryData(nativeSessionQueryKey, {
          status: 'SIGNED_IN',
          session: { ...SESSION, sessionId: 'next' },
        });
      });
    } else {
      rerender(
        action === '권한 회수' ? { ...TARGET, canWrite: false } : { ...TARGET, gatheringId: '8' },
      );
    }
    await waitFor(() => expect(signal?.aborted).toBe(true));
    expect(await pending).toBeNull();
    expect(reserve).toHaveBeenCalledOnce();
  },
);
