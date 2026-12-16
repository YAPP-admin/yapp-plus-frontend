# 설계 근거

조사 기준은 `origin/main`의 `89f1c83e`다. [YAP-137 구현](https://github.com/YAPP-admin/yapp-plus-frontend/pull/869)이 병합되어 별도 탐색 구현은 필요 없다.

## 배포 환경 판별

[개발 웹 배포](../../.github/workflows/ci.yml)와 [운영 웹 배포](../../.github/actions/vercel-deploy/action.yml)는 모두 빌드된 웹을 제공한다.
`import.meta.env.DEV`만으로는 Cloudflare 개발 웹을 열 수 없다. [Vite 설정](../../apps/web/vite.config.ts)의 `VERCEL_ENV` 기본값도 `development`라서 이 값만으로 구분할 수 없다.
개발 웹 작업에서만 명시적으로 플래그를 켜고 운영·Preview를 차단한다. 런타임 주소 검사로는 운영 번들에서 검수 구현을 제거할 수 없다.

[개발 앱 구성](../032-environment-delivery/dev-mobile-config.md)과 Doppler dev의 `MOBILE_WEB_URL`이 일치했다.
[일반 TestFlight](../../apps/mobile/eas.json)는 운영 웹을 상속한다. 기존 설치본의 연결은 기기에서 따로 확인한다.

## 화면과 상태

[목록](../../apps/web/src/pages/moim-list/ui/moim-list-page.tsx)은 유형과 ID를 전달하고 만들기 버튼을 `document.body`에 붙인다.
[모임 패널](../../apps/web/src/pages/dining/ui/dining-list-page.tsx)의 `inert`만으로는 버튼을 숨길 수 없다. 비활성 시 portal을 해제하고 목록은 유지한다.

기존 `StudyProvider`는 `MoimPreview`의 잔존 여부만 추적한다. 커뮤니티에서는 원래 `Tabs`의 수명과 연결해야 한다.
부모를 항상 검수 패널로 복원하면 앱에서 연 주소도 새로고침 후 패널로 돌아간다. URL에 출처 하나를 추가해 두 흐름을 구분한다.
[기존 탐색 계약](../../apps/web/AGENTS.md)에 따라 부모 이력은 Stackflow가 구성한다.
