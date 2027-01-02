/** 단일 사진 선택의 호출별 결과와 팀 캐시를 로깅에 연결하는 경계를 검증한다. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import { find5QueryKey } from '@yapp-plus/api/generated';
import type { PickPhotosResult } from '@yapp-plus/app-bridge';
import { pickPhotos } from '@yapp-plus/app-bridge/web';
import { configureAnalyticsCapture, type AnalyticsEvent } from '@/shared/lib/analytics/capture';
import { useTeamPhotoPicker } from './use-team-photo-picker';

vi.mock('@yapp-plus/app-bridge/web', () => ({
  isPhotoPickerSupported: () => true,
  pickPhotos: vi.fn<typeof pickPhotos>(),
}));
beforeEach(() => vi.resetAllMocks());

function setup() {
  const client = new QueryClient();
  const events: AnalyticsEvent[] = [];
  configureAnalyticsCapture(client, (event) => events.push(event));
  const onPrepared = vi.fn<(file: File) => void>();
  const utils = renderHook(
    () => useTeamPhotoPicker({ sessionId: 42, apiOptions: {}, onPrepared }),
    {
      wrapper: ({ children }: PropsWithChildren) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    },
  );

  return { ...utils, client, events, onPrepared };
}

it('선택할 때마다 현재 세션의 팀 캐시만 읽고 취소는 실패로 기록하지 않는다', async () => {
  const { result, client, events } = setup();
  const fetchQuery = vi.spyOn(client, 'fetchQuery');
  client.setQueryData(find5QueryKey({ path: { sessionId: 43 } }), { teamId: 8 });
  vi.mocked(pickPhotos).mockResolvedValue({ status: 'CANCELLED' });
  act(() => result.current.pick('library'));
  await waitFor(() => expect(pickPhotos).toHaveBeenCalledOnce());
  client.setQueryData(find5QueryKey({ path: { sessionId: 42 } }), { teamId: 7 });
  act(() => result.current.pick('camera'));
  await waitFor(() => expect(pickPhotos).toHaveBeenCalledTimes(2));
  expect(pickPhotos).toHaveBeenNthCalledWith(1, { source: 'library', maxFiles: 1 });
  expect(pickPhotos).toHaveBeenNthCalledWith(2, { source: 'camera', maxFiles: 1 });
  expect(fetchQuery).not.toHaveBeenCalled();
  expect(events).toStrictEqual([
    { name: 'team_cert_started', properties: { session_id: '42' } },
    { name: 'team_cert_started', properties: { session_id: '42', team_id: '7' } },
  ]);
});

it.each<{ response: PickPhotosResult; type: string }>([
  {
    response: { status: 'SUCCESS', photos: [], failures: ['TOO_LARGE'] },
    type: 'processing_failed',
  },
  { response: { status: 'ERROR', code: 'INVALID_IMAGE' }, type: 'invalid_image' },
])('준비 실패 안내에는 $type 분류만 기록한다', async ({ response, type }) => {
  const { result, events, onPrepared } = setup();
  vi.mocked(pickPhotos).mockResolvedValue(response);
  act(() => result.current.pick('library'));
  await waitFor(() => expect(result.current.error).toBeTruthy());
  expect(onPrepared).not.toHaveBeenCalled();
  expect(events).toStrictEqual([
    { name: 'team_cert_started', properties: { session_id: '42' } },
    { name: 'team_cert_upload_failed', properties: { error_type: type } },
  ]);
});

it('선택 화면 해제 뒤 도착한 실패는 기록하지 않는다', async () => {
  let finish: ((result: PickPhotosResult) => void) | undefined;
  const pending = new Promise<PickPhotosResult>((resolve) => {
    finish = resolve;
  });
  vi.mocked(pickPhotos).mockReturnValue(pending);
  const { result, events, unmount } = setup();
  act(() => result.current.pick('camera'));
  await waitFor(() => expect(pickPhotos).toHaveBeenCalledOnce());
  unmount();
  await act(async () => {
    finish?.({ status: 'ERROR', code: 'BUSY' });
    await pending;
  });
  expect(events).toStrictEqual([{ name: 'team_cert_started', properties: { session_id: '42' } }]);
});
