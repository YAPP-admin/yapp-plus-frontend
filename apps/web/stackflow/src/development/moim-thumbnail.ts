/** 목록과 상세에서 서버의 저장 참조를 이미지 주소로 추측하지 않습니다. */

/** 브라우저가 직접 표시할 수 있는 절대 HTTPS 주소만 반환합니다. */
export function moimThumbnailUrl(reference: string) {
  try {
    const url = new URL(reference);

    return url.protocol === 'https:' ? url.href : undefined;
  } catch {
    return undefined;
  }
}
