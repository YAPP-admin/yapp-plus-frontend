/** 수정용 파일 조건과 서명 응답을 검증하며, 원본 파일과 저장소 주소는 오류에 포함하지 않습니다. */
import {
  zGatheringPhotoReservationRequest,
  zGatheringPhotoReservationResponse,
  type GatheringPhotoReservationResponse,
} from '@yapp-plus/api/generated';
import { z } from 'zod';

const FILE = zGatheringPhotoReservationRequest.pick({ contentType: true, sizeBytes: true });
const ORIGIN = z.url({ protocol: /^https$/ }).refine((value) => new URL(value).origin === value);

/** 전체 선택을 먼저 검사해 뒤쪽 파일의 입력 오류로 앞쪽 파일만 예약되는 일을 막습니다. */
export function validatePhoto(file: File) {
  const result = FILE.safeParse({ contentType: file.type, sizeBytes: file.size });
  if (!result.success) {
    throw new Error(
      '사진은 JPEG 또는 PNG 형식으로 한 장당 1바이트 이상 10MB 이하만 추가할 수 있어요.',
    );
  }
  return result.data;
}

/** 앱에서 확인한 개발 저장소의 HTTPS origin만 허용합니다. 예약 응답에서 허용 대상을 추론하지 않습니다. */
export function isUploadOrigin(origin: string | undefined): origin is string {
  return ORIGIN.safeParse(origin).success;
}

/** 허용된 저장소에 브라우저에서 전송 가능한 서명 헤더를 전달합니다. */
export function uploadDestination(origin: string, reservation: GatheringPhotoReservationResponse) {
  const schema = zGatheringPhotoReservationResponse.extend({
    reference: z.string().trim().min(1),
    uploadUrl: z.url({ protocol: /^https$/ }),
  });
  const { uploadUrl, uploadHeaders, uploadExpiresAt, reservationExpiresAt } =
    schema.parse(reservation);
  const url = new URL(uploadUrl);
  const now = Date.now();
  if (
    url.protocol !== 'https:' ||
    url.origin !== origin ||
    url.username ||
    url.password ||
    url.hash ||
    Date.parse(uploadExpiresAt) <= now ||
    Date.parse(reservationExpiresAt) <= now
  ) {
    throw new Error('사진 업로드 예약을 다시 확인해 주세요.');
  }

  const headers = new Headers(uploadHeaders);
  // 브라우저가 원본 File의 크기로 Content-Length를 설정합니다.
  headers.delete('content-length');
  const forbidden =
    /^(authorization|proxy-.*|sec-.*|cookie|cookie2|host|origin|referer|connection|date|dnt|expect|keep-alive|permissions-policy|te|trailer|transfer-encoding|upgrade|via|access-control-request-.*)$/i;
  if ([...headers.keys()].some((name) => forbidden.test(name))) {
    throw new Error('사진 업로드 요청을 확인할 수 없어요.');
  }
  return { uploadUrl, signedHeaders: Object.fromEntries(headers) };
}
