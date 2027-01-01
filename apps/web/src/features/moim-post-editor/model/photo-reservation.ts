/** 모임 사진의 파일 조건과 서명 응답을 검증하며, 원본 파일과 저장소 주소는 오류에 포함하지 않습니다. */
import type { AttachmentInput } from '@seed-design/react';
import {
  zGatheringPhotoReservationRequest,
  zGatheringPhotoReservationResponse,
} from '@yapp-plus/api/generated';
import { z } from 'zod';

/** 사진의 File과 식별자는 화면 초안에만 보관하며 미리보기 URL은 포함하지 않습니다. */
export type MoimPostPhoto = NonNullable<AttachmentInput.RootProps['acceptedFileEntries']>[number];

const FILE = zGatheringPhotoReservationRequest.pick({ contentType: true, sizeBytes: true });

// 번개와 소모임의 예약 응답에서 파일 전송과 재시도에 사용하는 필드는 같습니다.
const RESERVATION = zGatheringPhotoReservationResponse.extend({
  reference: z.string().refine((value) => Boolean(value.trim())),
});
const FILE_ERROR =
  '사진은 JPEG 또는 PNG 형식으로 한 장당 1바이트 이상 10MB 이하만 추가할 수 있어요.';

function parseFile(file: File) {
  return FILE.safeParse({ contentType: file.type, sizeBytes: file.size });
}

/** 선택한 사진이 예약 조건에 맞지 않을 때 작성 화면에 표시할 안내를 반환합니다. */
export function getPhotoValidationError(file: File): string | undefined {
  return parseFile(file).success ? undefined : FILE_ERROR;
}

/** 전체 선택을 먼저 검사해 뒤쪽 파일의 입력 오류로 앞쪽 파일만 예약되는 일을 막습니다. */
export function validatePhoto(file: File) {
  const result = parseFile(file);

  if (!result.success) {
    throw new Error(FILE_ERROR);
  }

  return result.data;
}

/** 서버가 발급한 HTTPS 주소와 브라우저에서 전송 가능한 서명 헤더를 검증합니다. */
export function parsePhotoReservation(reservation: unknown) {
  const { reference, uploadUrl, uploadHeaders, uploadExpiresAt, reservationExpiresAt } =
    RESERVATION.parse(reservation);
  const expiresAt = Date.parse(reservationExpiresAt);
  const url = new URL(uploadUrl);
  const now = Date.now();

  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    url.hash ||
    Date.parse(uploadExpiresAt) <= now ||
    expiresAt <= now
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

  return {
    reference,
    expiresAt,
    destination: { uploadUrl, signedHeaders: Object.fromEntries(headers) },
  };
}
