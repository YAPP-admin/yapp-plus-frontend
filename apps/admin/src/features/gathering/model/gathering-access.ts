/** 정책과 API가 확정되기 전까지 소모임 메뉴와 화면을 여는 환경을 결정합니다. */

/** 로컬 개발 서버와 개발 배포에서만 true이며, 운영 빌드에서는 메뉴를 숨기고 직접 주소도 열지 않습니다. */
export function isGatheringEnabled() {
  return import.meta.env.DEV || import.meta.env.ADMIN_DEV_DEPLOYMENT;
}
