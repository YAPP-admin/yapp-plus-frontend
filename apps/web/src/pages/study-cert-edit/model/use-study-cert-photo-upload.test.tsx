/** 개발 앱의 실제 인증 Provider와 생성 SDK를 사용해 수정 사진의 전송과 편집 수명을 검증합니다. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { fakeGatheringPhotoReservationResponse } from '@yapp-plus/api/generated/faker';
import { http, HttpResponse } from 'msw';
import { afterEach, expect, it, vi } from 'vitest';
import { NativeAuthSessionProvider, nativeSessionQueryKey } from '@/features/auth';
import type { MoimPostPhoto } from '@/features/moim-post-editor';
import { apiBaseUrl, server } from '@/mocks/server';
import { validatePhoto } from './photo-reservation';
import { useStudyCertPhotoUpload } from './use-study-cert-photo-upload';

const ORIGIN = 'https://storage.test';
const RESERVE = `${apiBaseUrl}/api/gatherings/7/posts/42/photo-uploads`;
const PUT = `${ORIGIN}/gathering-post-uploads/:key`;
const SESSION = {
  userId: 11,
  sessionId: 'session',
  accessToken: 'test-token',
  tokenVersion: 1,
  expiresAt: 1,
};
const TARGET = {
  post: { id: 42, authorId: 11 },
  gatheringId: '7',
  canWrite: true,
};
const CHECKSUM = 'ungWv48Bz+pBQUDeXa4iI7ADYaOWF3qctBD/YfIAFa0=';
function photo(id: string, type = 'image/png', content: BlobPart = 'abc'): MoimPostPhoto {
  return { id, file: new File([content], id, { type }), status: 'pending' };
}

function reservation(key: string, type = 'image/png') {
  const reference = `gathering-post-uploads/${key}`;

  return {
    ...fakeGatheringPhotoReservationResponse(),
    reference,
    uploadUrl: `${ORIGIN}/${reference}?X-Amz-Signature=private`,
    uploadHeaders: {
      'Content-Type': type,
      'content-length': '3',
      'If-None-Match': '*',
      'x-amz-checksum-sha256': CHECKSUM,
      'x-amz-meta-test': 'additional',
    },
    uploadExpiresAt: new Date(Date.now() + 300_000).toISOString(),
    reservationExpiresAt: new Date(Date.now() + 3_600_000).toISOString(),
  };
}

function waitForPut() {
  let release: () => void;
  const promise = new Promise<void>((done) => {
    release = done;
  });

  return { resolve: () => release(), promise };
}

function mount(target: Parameters<typeof useStudyCertPhotoUpload>[0] = TARGET) {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Safari YAPPPlusWebView');
  const client = new QueryClient();
  client.setQueryData(nativeSessionQueryKey, { status: 'SIGNED_IN', session: SESSION });
  const hook = renderHook(useStudyCertPhotoUpload, {
    initialProps: target,
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>
        <NativeAuthSessionProvider>{children}</NativeAuthSessionProvider>
      </QueryClientProvider>
    ),
  });

  return { ...hook, client };
}
afterEach(() => vi.restoreAllMocks());

it('순차 예약과 PUT 동안 중복 실행을 막고 원본과 서명 정보를 캐시에 남기지 않는다', async () => {
  const calls: string[] = [];
  const gate = waitForPut();
  const files = [photo('first'), photo('second', 'image/jpeg')];
  server.use(
    http.post(RESERVE, async ({ request }) => {
      const key = calls.length === 0 ? 'first' : 'second';
      const type = key === 'first' ? 'image/png' : 'image/jpeg';
      calls.push(`reserve-${key}`);
      expect(request.headers.get('authorization')).toBe('Bearer test-token');
      expect(await request.json()).toEqual({
        contentType: type,
        sizeBytes: 3,
        checksumSha256: CHECKSUM,
      });

      return HttpResponse.json(reservation(key, type), { status: 201 });
    }),
    http.put(PUT, async ({ request, params }) => {
      calls.push(`put-${String(params.key)}`);
      expect(request.credentials).toBe('omit');
      expect(request.headers.has('authorization')).toBe(false);
      expect(request.headers.get('if-none-match')).toBe('*');
      expect(request.headers.get('x-amz-checksum-sha256')).toBe(CHECKSUM);
      expect(request.headers.get('x-amz-meta-test')).toBe('additional');
      expect(await request.text()).toBe('abc');

      if (params.key === 'second') {
        await gate.promise;
      }

      return new HttpResponse();
    }),
  );
  const { result, client } = mount();
  const invalidate = vi.spyOn(client, 'invalidateQueries');
  let pending: Promise<string[]> | undefined;
  act(() => {
    pending = result.current.mutateAsync(files);
  });
  await waitFor(() =>
    expect(calls).toEqual(['reserve-first', 'put-first', 'reserve-second', 'put-second']),
  );
  expect(result.current.isPending).toBe(true);
  await expect(result.current.mutateAsync(files)).rejects.toThrow('시작할 수 없어요');

  for (const { state } of client.getMutationCache().getAll()) {
    expect(state.variables).toBeUndefined();
    expect(state.data).toBeUndefined();
  }
  await act(async () => {
    gate.resolve();
    await expect(pending).resolves.toEqual([
      'gathering-post-uploads/first',
      'gathering-post-uploads/second',
    ]);
  });
  await waitFor(() => expect(result.current.isPending).toBe(false));
  expect(invalidate).not.toHaveBeenCalled();
  expect(
    JSON.stringify(
      client
        .getMutationCache()
        .getAll()
        .map((m) => m.state),
    ),
  ).not.toMatch(/private|gathering-post-uploads/);
});

it('부분 실패 뒤 유효한 참조를 재사용하고 순서 변경과 예약 만료를 반영한다', async () => {
  let count = 0;
  const puts: string[] = [];
  server.use(
    http.post(RESERVE, () => HttpResponse.json(reservation(String(++count)), { status: 201 })),
    http.put(PUT, ({ params }) => {
      puts.push(String(params.key));

      return new HttpResponse(null, { status: params.key === '2' ? 403 : 200 });
    }),
  );
  const { result } = mount();
  const a = photo('a');
  const b = photo('b');
  const c = photo('c');
  const files = [a, b, c];
  await act(async () => {
    await expect(result.current.mutateAsync(files)).rejects.toThrow('다시 시도');
  });
  await waitFor(() => expect(result.current.error?.message).toContain('다시 시도'));
  expect(puts).toEqual(['1', '2']);
  expect(files).toEqual([a, b, c]);
  const now = Date.now();
  vi.spyOn(Date, 'now').mockReturnValue(now + 310_000);
  await act(async () => {
    await expect(result.current.mutateAsync([b, a, c])).resolves.toEqual([
      'gathering-post-uploads/3',
      'gathering-post-uploads/1',
      'gathering-post-uploads/4',
    ]);
  });
  await waitFor(() => expect(result.current.isPending).toBe(false));
  vi.spyOn(Date, 'now').mockReturnValue(now + 3_601_000);
  await act(async () => {
    await expect(result.current.mutateAsync([a, b])).resolves.toEqual([
      'gathering-post-uploads/5',
      'gathering-post-uploads/3',
    ]);
  });
  expect(puts).toEqual(['1', '2', '3', '4', '5']);
});

it.each([
  { ...TARGET, canWrite: false },
  { ...TARGET, post: { id: 42, authorId: null } },
  { ...TARGET, post: { id: 42, authorId: 12 } },
])('권한이 없으면 예약하지 않는다 %j', async (target) => {
  const reserve = vi.fn<() => Response>(() => new HttpResponse(null, { status: 403 }));
  server.use(http.post(RESERVE, reserve));
  const { result } = mount(target);
  await act(async () => {
    await expect(result.current.mutateAsync([photo('a')])).rejects.toThrow(/권한|사용할 수 없어요/);
  });
  expect(reserve).not.toHaveBeenCalled();
});

it('뒤쪽 파일의 형식 오류도 예약 전에 확인한다', async () => {
  const reserve = vi.fn<() => Response>(() => new HttpResponse(null, { status: 400 }));
  server.use(http.post(RESERVE, reserve));
  const { result } = mount();
  await act(async () => {
    await expect(
      result.current.mutateAsync([photo('a'), photo('b', 'image/heic')]),
    ).rejects.toThrow('JPEG');
  });
  expect(reserve).not.toHaveBeenCalled();
});

it('별도 설정 없이 예약 응답의 HTTPS 주소로 서명 헤더만 전달한다', async () => {
  const url = 'https://another-storage.test/gathering-post-uploads/a';
  const put = vi.fn<() => void>();
  server.use(
    http.post(RESERVE, () =>
      HttpResponse.json({ ...reservation('a'), uploadUrl: url }, { status: 201 }),
    ),
    http.put(url, ({ request }) => {
      expect(request.headers.get('authorization')).toBeNull();
      expect(request.headers.get('x-amz-checksum-sha256')).toBe(CHECKSUM);
      expect(request.credentials).toBe('omit');
      put();

      return new HttpResponse();
    }),
  );
  const { result } = mount();
  await act(async () => {
    await expect(result.current.mutateAsync([photo('a')])).resolves.toEqual([
      'gathering-post-uploads/a',
    ]);
  });
  expect(put).toHaveBeenCalledOnce();
});

it.each(['편집 종료', '계정 전환'])(
  '%s 시 전송을 중단하고 다음 파일을 예약하지 않는다',
  async (action) => {
    const gate = waitForPut();
    const reserve = vi.fn<() => Response>(() =>
      HttpResponse.json(reservation('a'), { status: 201 }),
    );
    let signal: AbortSignal | undefined;
    server.use(
      http.post(RESERVE, reserve),
      http.put(PUT, async ({ request }) => {
        signal = request.signal;
        await gate.promise;

        return new HttpResponse();
      }),
    );
    const { result, unmount, client } = mount();
    const pending = result.current.mutateAsync([photo('a'), photo('b')]).catch(() => null);
    await waitFor(() => expect(signal?.aborted).toBe(false));

    if (action === '편집 종료') {
      unmount();
    } else {
      act(() => {
        client.setQueryData(nativeSessionQueryKey, {
          status: 'SIGNED_IN',
          session: { ...SESSION, userId: 12 },
        });
      });
    }
    await waitFor(() => expect(signal?.aborted).toBe(true));
    gate.resolve();
    expect(await pending).toBeNull();
    expect(reserve).toHaveBeenCalledTimes(1);
  },
);

it.each([1, 10_485_760])('파일 크기 %i바이트를 허용한다', (size) => {
  const file = photo('test', 'image/png', new Uint8Array(size)).file;
  expect(validatePhoto(file).sizeBytes).toBe(size);
});

it.each([0, 10_485_761])('파일 크기 %i바이트를 거부한다', (size) => {
  const file = photo('test', 'image/png', new Uint8Array(size)).file;
  expect(() => validatePhoto(file)).toThrow('10MB');
});

it.each(['image/webp', 'image/gif', ''])('지원하지 않는 형식 %s을 거부한다', (type) => {
  expect(() => validatePhoto(photo('a.png', type).file)).toThrow('JPEG');
});

it.each([
  { uploadUrl: 'http://storage.test/gathering-post-uploads/a?X-Amz-Signature=private' },
  { uploadUrl: 'https://user@storage.test/gathering-post-uploads/a?X-Amz-Signature=private' },
  { uploadUrl: 'https://storage.test/gathering-post-uploads/a#fragment' },
  { uploadHeaders: { ...reservation('a').uploadHeaders, Authorization: 'private' } },
  { reference: '' },
  { uploadExpiresAt: new Date(0).toISOString() },
  { reservationExpiresAt: new Date(0).toISOString() },
])(
  '잘못된 예약 응답은 PUT 전에 거부하고 민감한 값을 오류에 남기지 않는다 (%#)',
  async (override) => {
    const put = vi.fn<() => Response>(() => new HttpResponse());
    server.use(
      http.post(RESERVE, () =>
        HttpResponse.json({ ...reservation('a'), ...override }, { status: 201 }),
      ),
      http.put('*', put),
    );
    const { result } = mount();
    await act(async () => {
      await expect(result.current.mutateAsync([photo('a')])).rejects.toThrow('다시 시도');
    });
    expect(put).not.toHaveBeenCalled();
  },
);

it('예약 API의 인증 실패는 상태만 전달하고 응답 본문을 제거한다', async () => {
  server.use(http.post(RESERVE, () => HttpResponse.json({ message: 'private' }, { status: 401 })));
  const { result } = mount();
  await act(async () => {
    await expect(result.current.mutateAsync([photo('a')])).rejects.toMatchObject({
      status: 401,
      body: undefined,
    });
  });
});

it('같은 파일을 다른 글에 추가하면 이전 글에서 받은 참조를 사용하지 않는다', async () => {
  server.use(
    http.post(RESERVE, () => HttpResponse.json(reservation('a'), { status: 201 })),
    http.post(`${apiBaseUrl}/api/gatherings/7/posts/43/photo-uploads`, () =>
      HttpResponse.json(reservation('b'), { status: 201 }),
    ),
    http.put(PUT, () => new HttpResponse()),
  );
  const { result, rerender } = mount();
  const files = [photo('a')];
  await act(async () => {
    await expect(result.current.mutateAsync(files)).resolves.toEqual(['gathering-post-uploads/a']);
  });
  rerender({ ...TARGET, post: { ...TARGET.post, id: 43 } });
  await waitFor(() => expect(result.current.isPending).toBe(false));
  await act(async () => {
    await expect(result.current.mutateAsync(files)).resolves.toEqual(['gathering-post-uploads/b']);
  });
});
