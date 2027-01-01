/** 신규 및 수정 인증 글이 공유하는 사진 예약 입력의 경계를 확인합니다. */
import { expect, it } from 'vitest';
import { getPhotoValidationError, validatePhoto } from './photo-reservation';

function file(size: number, type = 'image/png') {
  return new File([new Uint8Array(size)], 'test', { type });
}

it.each([1, 10_485_760])('파일 크기 %i바이트를 허용한다', (size) => {
  const photo = file(size);
  expect(getPhotoValidationError(photo)).toBeUndefined();
  expect(validatePhoto(photo).sizeBytes).toBe(size);
});

it.each([0, 10_485_761])('파일 크기 %i바이트를 거부한다', (size) => {
  expect(getPhotoValidationError(file(size))).toContain('10MB');
});

it.each(['image/webp', 'image/gif', ''])('지원하지 않는 형식 %s을 거부한다', (type) => {
  expect(getPhotoValidationError(file(1, type))).toContain('JPEG');
});
