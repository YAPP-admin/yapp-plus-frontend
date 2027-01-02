/** 이미지 파일을 서버가 발급한 임시 주소로 올립니다. */

type ImageMetadata = {
  filename: string;
  sizeBytes: number;

  /** 업로드한 내용이 파일과 같은지 저장소가 확인하는 SHA-256 체크섬(Base64)입니다. */
  checksumSha256: string;
};

type PresignedUpload = {
  uploadUrl: string;
  signedHeaders: Record<string, string>;
  imageKey: string;
};

/** 발급받은 주소에 올리고, 저장 요청에 넣을 이미지 키를 반환합니다. */
export async function uploadImage(
  file: File,
  presign: (metadata: ImageMetadata) => Promise<PresignedUpload>,
) {
  const { uploadUrl, signedHeaders, imageKey } = await presign({
    filename: file.name,
    sizeBytes: file.size,
    checksumSha256: await getSha256Base64(file),
  });
  const upload = await fetch(uploadUrl, { method: 'PUT', headers: signedHeaders, body: file });

  if (!upload.ok) {
    throw new Error(`이미지 업로드 실패 (${upload.status})`);
  }

  return imageKey;
}

async function getSha256Base64(file: File) {
  const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
  let binary = '';

  for (const byte of new Uint8Array(digest)) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary);
}
