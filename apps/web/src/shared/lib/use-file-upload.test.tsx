/** 파일 전송의 인증 격리·취소 전달·Mutation 캐시 경계를 검증합니다. */
import { act, renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import type { Options } from 'ky';
import { calculateFileChecksum, useFileUpload } from './use-file-upload';

const { put } = vi.hoisted(() => ({
  put: vi.fn<(url: string, options?: Options) => Promise<void>>(),
}));
vi.mock('ky', () => ({ default: { put } }));

it('파일 바이트의 알려진 SHA-256 값을 반환하고 취소된 계산은 시작하지 않는다', async () => {
  const file = new File(['abc'], 'proof.png', { type: 'image/png' });
  const controller = new AbortController();
  expect(await calculateFileChecksum(file, controller.signal)).toBe(
    'ungWv48Bz+pBQUDeXa4iI7ADYaOWF3qctBD/YfIAFa0=',
  );
  controller.abort(new Error('사진 준비 취소'));
  await expect(calculateFileChecksum(file, controller.signal)).rejects.toThrow('사진 준비 취소');
});

it('파일은 캐시에 저장하지 않고 인증 없는 PUT에 서명 헤더와 취소 signal을 전달한다', async () => {
  let notifyStarted: (() => void) | undefined;
  const started = new Promise<void>((resolve) => {
    notifyStarted = resolve;
  });
  put.mockImplementationOnce((_url, options) => {
    notifyStarted?.();

    return new Promise((_resolve, reject) => {
      options?.signal?.addEventListener('abort', () => reject(new Error('민감한 전송 정보')));
    });
  });
  const client = new QueryClient();
  const { result, unmount } = renderHook(() => useFileUpload(), {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
  const file = new File(['photo'], 'proof.png', { type: 'image/png' });
  const signal = new AbortController();
  const destination = {
    uploadUrl: 'https://storage.test/upload',
    signedHeaders: { 'Content-Type': 'image/png' },
  };
  await act(async () => {
    const pending = result.current.uploadFile(file, destination, signal.signal);
    await started;
    const [mutation] = client.getMutationCache().getAll();
    expect(mutation?.state.variables).toBeUndefined();
    expect(mutation?.state.data).toBeUndefined();
    expect(put).toHaveBeenCalledWith(destination.uploadUrl, {
      body: file,
      headers: destination.signedHeaders,
      signal: signal.signal,
      timeout: 30_000,
      retry: 0,
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
    });
    signal.abort();
    await expect(pending).rejects.toThrow('파일을 업로드하지 못했어요.');
    expect(mutation?.state.error?.message).not.toContain('민감한');
  });
  unmount();
  client.clear();
});
