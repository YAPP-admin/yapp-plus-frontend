/** 배포 빌드에서는 명시된 개발 설정만 허용하고 Vercel 배포를 차단합니다. */
export function moimPreviewEnabled(flag: string | undefined, vercelEnv: string | undefined) {
  return flag === 'true' && vercelEnv !== 'production' && vercelEnv !== 'preview';
}
