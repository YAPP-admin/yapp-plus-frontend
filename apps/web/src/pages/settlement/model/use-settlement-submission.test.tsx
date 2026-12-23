/** 서명 헤더·업로드 순서·저장 실패와 불확실한 접수의 재요청 정책을 API 경계에서 검증합니다. */
import { act, renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { expect, it, vi } from 'vitest';
import { apiBaseUrl, server } from '@/mocks/server';
import { configureAnalyticsCapture, type AnalyticsEvent } from '@/shared/lib/analytics/capture';
import { listQueryKey } from '@yapp-plus/api/generated';
import { useSettlementSubmission } from './use-settlement-submission';

const BODY = {
  bank: 'TOSS',
  accountNumber: '001-234',
  accountHolder: '김야뿌',
  totalAmount: 1001,
  perPersonAmount: 500,
  recipientUserIds: [2],
} as const;
function mount(editing?: { settlementId: number; expectedRevision: number }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const events: AnalyticsEvent[] = [];
  const capture = vi.fn<(event: AnalyticsEvent) => void>((event) => {
    events.push(event);
  });
  configureAnalyticsCapture(client, capture);
  const result = renderHook(() => useSettlementSubmission(3, { baseUrl: apiBaseUrl }, editing), {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });

  return { ...result, client, events, capture };
}
const body = () => ({ ...BODY, recipientUserIds: [...BODY.recipientUserIds] });

it('사진 checksum·서명 헤더를 사용해 PUT 후 생성하고 목록을 무효화한다', async () => {
  const calls: string[] = [];
  const file = new File(['photo'], 'receipt.png', { type: 'image/png' });
  const checksum = btoa(
    String.fromCharCode(
      ...new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer())),
    ),
  );
  server.use(
    http.post(`${apiBaseUrl}/api/afterparties/3/settlement-images/presign`, async ({ request }) => {
      expect(await request.json()).toEqual({
        filename: 'receipt.png',
        contentType: 'image/png',
        sizeBytes: file.size,
        checksumSha256: checksum,
      });
      calls.push('presign');

      return HttpResponse.json({
        imageId: 7,
        uploadUrl: 'https://upload.yapp.test/proof',
        signedHeaders: { 'x-amz-checksum-sha256': checksum, 'Content-Type': 'image/png' },
        expiresAt: new Date().toISOString(),
      });
    }),
    http.put('https://upload.yapp.test/proof', async ({ request }) => {
      expect(request.headers.get('authorization')).toBeNull();
      expect(request.headers.get('x-amz-checksum-sha256')).toBe(checksum);
      expect(await request.text()).toBe('photo');
      calls.push('put');

      return new HttpResponse(null, { status: 200 });
    }),
    http.post(`${apiBaseUrl}/api/afterparties/3/settlements`, async ({ request }) => {
      expect(await request.json()).toEqual({ ...body(), imageIds: [7] });
      calls.push('create');

      return HttpResponse.json(
        { settlementId: 9, isMe: true, myAmount: 0, paymentStatus: null, statusChangedAt: null },
        { status: 201 },
      );
    }),
  );
  const { result, client, events, capture } = mount();
  const invalidate = vi.spyOn(client, 'invalidateQueries');
  const key = listQueryKey({ baseUrl: apiBaseUrl, path: { afterpartyId: 3 } });
  client.setQueryData(key, { items: [], nextCursor: null });
  await act(async () =>
    expect(await result.current.submit(body(), [{ id: 'proof', file, status: 'pending' }])).toBe(
      true,
    ),
  );
  expect(calls).toEqual(['presign', 'put', 'create']);
  expect(events.map((event) => event.name)).toEqual(['settlement_created']);
  expect(capture).toHaveBeenCalledBefore(invalidate);
  expect(client.getQueryState(key)?.isInvalidated).toBe(true);
});

it('사진 업로드 실패에서는 정산 생성을 호출하지 않고 재시도 성공과 구분한다', async () => {
  let created = false;
  server.use(
    http.put(
      `${apiBaseUrl}/__development/settlement-images/:id`,
      () => new HttpResponse(null, { status: 500 }),
      { once: true },
    ),
    http.post(`${apiBaseUrl}/api/afterparties/3/settlements`, () => {
      created = true;

      return HttpResponse.json({
        settlementId: 1,
        isMe: true,
        myAmount: 0,
        paymentStatus: null,
        statusChangedAt: null,
      });
    }),
  );
  const { result, events } = mount();
  const file = new File(['x'], 'r.png', { type: 'image/png' });
  const submit = () => result.current.submit(body(), [{ id: 'proof', file, status: 'pending' }]);
  await act(async () => {
    expect(await submit()).toBe(false);
  });
  expect(created).toBe(false);
  expect(result.current.error).toContain('사진을 업로드하지 못');
  expect(result.current.uncertain).toBe(false);
  expect(events).toEqual([
    {
      name: 'settlement_proof_upload_failed',
      properties: { dining_id: '3', is_edit: false, photo_count: 1, error_type: 'upload_failed' },
    },
  ]);
  await act(async () => expect(await submit()).toBe(true));
  expect(created).toBe(true);
  expect(events.map((event) => event.name)).toEqual([
    'settlement_proof_upload_failed',
    'settlement_created',
  ]);
});

it.each(['checksum_failed', 'presign_failed'])(
  '수정 증빙 %s에서 기존 사진을 제외한다',
  async (errorType) => {
    const { result, events } = mount({ settlementId: 7, expectedRevision: 1 });
    const file = new File(['x'], 'r.png', { type: 'image/png' });

    if (errorType === 'checksum_failed') {
      vi.spyOn(file, 'arrayBuffer').mockRejectedValue(new Error('사진 읽기 실패'));
    } else {
      server.use(
        http.post(`${apiBaseUrl}/api/afterparties/3/settlement-images/presign`, () =>
          HttpResponse.json({ message: '발급 실패' }, { status: 400 }),
        ),
      );
    }
    await act(async () => {
      expect(
        await result.current.submit(
          body(),
          [
            { id: 'first', file, status: 'pending' },
            { id: 'second', file, status: 'pending' },
          ],
          [101],
        ),
      ).toBe(false);
    });
    expect(events).toEqual([
      {
        name: 'settlement_proof_upload_failed',
        properties: { dining_id: '3', is_edit: true, photo_count: 2, error_type: errorType },
      },
    ]);
  },
);

it.each([400, 503])('생성 HTTP %s 응답은 거절과 불확실한 접수를 구분한다', async (status) => {
  server.use(
    http.post(`${apiBaseUrl}/api/afterparties/3/settlements`, () =>
      HttpResponse.json({ message: '실패' }, { status }),
    ),
  );
  const { result, events } = mount();
  await act(async () => expect(await result.current.submit(body(), [])).toBe(false));
  expect(events).toEqual([
    {
      name: 'settlement_submit_failed',
      properties: {
        dining_id: '3',
        is_edit: false,
        error_type: status === 400 ? 'client_error' : 'server_error',
      },
    },
  ]);
  expect(result.current.uncertain).toBe(status === 503);
  expect(result.current.error).not.toBeNull();
});

it.each(['presign', 'create', 'update'])(
  '%s 응답 대기 중 이탈하면 후속 요청과 성공 처리를 하지 않는다',
  async (stage) => {
    let notifyStarted: (() => void) | undefined;
    const started = new Promise<void>((resolve) => {
      notifyStarted = resolve;
    });
    let releaseResponse: (() => void) | undefined;
    const response = new Promise<void>((resolve) => {
      releaseResponse = resolve;
    });
    const calls: string[] = [];
    server.use(
      http.post(`${apiBaseUrl}/api/afterparties/3/settlement-images/presign`, async () => {
        calls.push('presign');

        if (stage === 'presign') {
          notifyStarted?.();
          await response;
        }

        return HttpResponse.json({
          imageId: 7,
          uploadUrl: 'https://upload.yapp.test/cancel',
          signedHeaders: {},
          expiresAt: new Date().toISOString(),
        });
      }),
      http.put('https://upload.yapp.test/cancel', () => {
        calls.push('put');

        return new HttpResponse(null, { status: 200 });
      }),
      http.post(`${apiBaseUrl}/api/afterparties/3/settlements`, async () => {
        calls.push('create');
        notifyStarted?.();
        await response;

        return HttpResponse.json(
          { settlementId: 9, isMe: true, myAmount: 0, paymentStatus: null, statusChangedAt: null },
          { status: 201 },
        );
      }),
      http.put(`${apiBaseUrl}/api/afterparties/3/settlements/9`, async () => {
        calls.push('update');
        notifyStarted?.();
        await response;

        return HttpResponse.json({
          settlementId: 9,
          isMe: true,
          myAmount: 0,
          paymentStatus: null,
          statusChangedAt: null,
        });
      }),
    );
    const { result, unmount, client, events } = mount(
      stage === 'update' ? { settlementId: 9, expectedRevision: 1 } : undefined,
    );
    await act(async () => {
      const pending = result.current.submit(body(), [
        { id: 'proof', file: new File(['x'], 'r.png', { type: 'image/png' }), status: 'pending' },
      ]);
      await started;
      unmount();
      releaseResponse?.();
      expect(await pending).toBe(false);
    });
    expect(calls).toEqual(stage === 'presign' ? ['presign'] : ['presign', 'put', stage]);
    expect(events).toEqual([]);
    client.clear();
  },
);

it('저장 응답의 계약 오류는 중복 요청을 막고 확인을 안내한다', async () => {
  let calls = 0;
  server.use(
    http.post(`${apiBaseUrl}/api/afterparties/3/settlements`, () => {
      calls += 1;

      return HttpResponse.json({ settlementId: 9 }, { status: 201 });
    }),
  );
  const { result, events } = mount();
  await act(async () => {
    expect(await result.current.submit(body(), [])).toBe(false);
  });
  expect(calls).toBe(1);
  expect(result.current.uncertain).toBe(true);
  expect(result.current.error).toContain('등록 여부를 확인하지 못했어요');
  expect(events).toEqual([
    {
      name: 'settlement_submit_failed',
      properties: { dining_id: '3', is_edit: false, error_type: 'invalid_response' },
    },
  ]);
});

it.each(['presign', 'create'] as const)(
  '투표 진행 중 %s 거절은 안내하고 후속 요청을 중단한다',
  async (stage) => {
    const create = vi.fn<() => Response>(() =>
      HttpResponse.json({ code: 'SETTLEMENT_VOTING_OPEN', message: '마감 전' }, { status: 409 }),
    );
    const upload = vi.fn<() => Response>(() => new HttpResponse(null, { status: 200 }));
    server.use(
      http.post(`${apiBaseUrl}/api/afterparties/3/settlement-images/presign`, () =>
        stage === 'presign'
          ? HttpResponse.json(
              { code: 'SETTLEMENT_VOTING_OPEN', message: '마감 전' },
              { status: 409 },
            )
          : HttpResponse.json({
              imageId: 7,
              uploadUrl: 'https://upload.yapp.test/proof',
              signedHeaders: {},
              expiresAt: new Date().toISOString(),
            }),
      ),
      http.put('https://upload.yapp.test/proof', upload),
      http.post(`${apiBaseUrl}/api/afterparties/3/settlements`, create),
    );
    const { result, events } = mount();
    const file = new File(['photo'], 'receipt.png', { type: 'image/png' });
    await act(async () =>
      expect(await result.current.submit(body(), [{ id: 'proof', file, status: 'pending' }])).toBe(
        false,
      ),
    );
    expect(result.current.error).toBe('투표가 마감된 후 정산할 수 있어요.');
    expect(events).toStrictEqual(
      stage === 'presign'
        ? []
        : [
            {
              name: 'settlement_submit_failed',
              properties: { dining_id: '3', is_edit: false, error_type: 'conflict' },
            },
          ],
    );
    expect(upload).toHaveBeenCalledTimes(stage === 'presign' ? 0 : 1);
    expect(create).toHaveBeenCalledTimes(stage === 'presign' ? 0 : 1);
  },
);

it('기존 정산 사진 예약에는 정산 ID를 전달한다', async () => {
  let requestBody: unknown;
  server.use(
    http.post(`${apiBaseUrl}/api/afterparties/3/settlement-images/presign`, async ({ request }) => {
      requestBody = await request.json();

      return new HttpResponse(null, { status: 503 });
    }),
  );
  const { result } = mount({ settlementId: 9, expectedRevision: 1 });
  const file = new File(['photo'], 'receipt.png', { type: 'image/png' });
  await act(async () => {
    await result.current.submit(body(), [{ id: 'proof', file, status: 'pending' }]);
  });
  expect(requestBody).toMatchObject({ settlementId: 9 });
});
