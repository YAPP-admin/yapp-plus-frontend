/** 파일 체크섬과 서명 URL 전송만 담당합니다. URL 발급·최종 접수·오류 안내는 호출 기능이 소유합니다. */
import { useRef } from 'react';
import { useMutation } from '@tanstack/react-query';
import ky from 'ky';

/** 서버가 발급한 URL과 서명 헤더입니다. 회원 API의 인증 설정을 전달하지 않습니다. */
type UploadDestination = { uploadUrl: string; signedHeaders?: Record<string, string> };
type UploadRequest = { file: File; destination: UploadDestination; signal: AbortSignal };

/** 파일 바이트의 SHA-256을 presign 요청에 사용하는 Base64로 반환합니다. */
export async function calculateFileChecksum(file: File, signal: AbortSignal): Promise<string> {
  signal.throwIfAborted();
  const bytes = await file.arrayBuffer();
  signal.throwIfAborted();
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  signal.throwIfAborted();

  return btoa(String.fromCharCode(...new Uint8Array(digest)));
}

/** 호출자는 파일을 순차 전송하고 화면 수명의 signal을 전달합니다. 파일은 Mutation 변수·결과에 남기지 않습니다. */
export function useFileUpload() {
  const requestRef = useRef<UploadRequest | null>(null);
  const mutation = useMutation({
    networkMode: 'always',
    mutationFn: async (): Promise<void> => {
      const request = requestRef.current;
      requestRef.current = null;

      if (!request) {
        throw new Error('업로드할 파일이 없어요.');
      }
      const { file, destination, signal } = request;

      try {
        signal.throwIfAborted();
        await ky.put(destination.uploadUrl, {
          body: file,
          headers: destination.signedHeaders,
          signal,
          timeout: 30_000,
          retry: 0,
          credentials: 'omit',
          redirect: 'error',
          referrerPolicy: 'no-referrer',
        });
        signal.throwIfAborted();
      } catch {
        // HTTP 오류의 Request·사진 바이트·서명 URL이 Mutation 오류에 남지 않게 합니다.
        throw new Error('파일을 업로드하지 못했어요.');
      }
    },
  });

  async function uploadFile(file: File, destination: UploadDestination, signal: AbortSignal) {
    signal.throwIfAborted();
    requestRef.current = { file, destination, signal };

    try {
      await mutation.mutateAsync();
    } finally {
      requestRef.current = null;
      mutation.reset();
    }
  }

  return { uploadFile };
}
