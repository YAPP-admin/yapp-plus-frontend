/** Vite가 NITRO_PRESET에서 정하는 서버 빌드 상수이며 런타임 환경 변수로 변경하지 않습니다. */
declare const SENTRY_CLOUDFLARE_BUILD: boolean;

// Vite의 ImportMetaEnv 선언과 병합하기 위해 interface를 사용합니다.
// oxlint-disable-next-line typescript/consistent-type-definitions
interface ImportMetaEnv {
  /** Cloudflare 개발 배포 빌드에서만 활성화되는 관리자 화면 표시 값입니다. */
  readonly ADMIN_DEV_DEPLOYMENT: boolean;
}
