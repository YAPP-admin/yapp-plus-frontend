# 개발 앱 소모임 검수 절차

[명세](spec.md) · [화면 계약](contracts/preview.md) · [복구 절차](plan.md)

## 문서와 구현 검증

저장소 루트에서 문서 단계는 다음 두 명령으로 확인한다.

```sh
SPECIFY_FEATURE_DIRECTORY=specs/042-moim-dev-preview bash .specify/scripts/bash/check-prerequisites.sh --require-spec --json
mise exec -- pnpm exec oxfmt --check specs/042-moim-dev-preview
```

이하 절차는 선행 구현과 워크스페이스 의존성이 준비된 뒤 수행한다.
변경한 파일의 포맷·린트와 인접 테스트를 실행하고 단계 리뷰 전에 웹 타입을 확인한다.

```sh
mise exec -- pnpm --filter @yapp-plus/web exec vitest run stackflow/src/{stack,account-boundary,moim-production}.test.tsx stackflow/src/development/{moim-preview,study-cert-preview}.test.tsx src/pages/{moim-list/ui/moim-list-page,dining/ui/dining-detail-page}.test.tsx
mise exec -- pnpm --filter @yapp-plus/web typecheck
mise exec -- node --run dev:web
```

## 빌드 격리 (FR-001·006)

같은 소스와 공개 설정으로 아래 행을 각각 실행한다. 다음 빌드가 `dist`를 덮어쓰기 전에 해시, 산출물과 화면을 확인한다.

| `VERCEL_ENV`                | `VITE_ENABLE_MOIM_PREVIEW` | 기대 결과                       |
| --------------------------- | -------------------------- | ------------------------------- |
| 미지정                      | `true`                     | 개발 웹에서 검수 가능           |
| 미지정                      | 미지정 또는 `false`        | 준비 안내와 NotFound            |
| `production` 또는 `preview` | `true`                     | 오주입에도 준비 안내와 NotFound |

```sh
# 첫 행의 예시. 나머지 행에서는 두 환경 변수만 표에 맞게 바꾼다.
env -u VERCEL_ENV VITE_ENABLE_MOIM_PREVIEW=true mise exec -- pnpm exec turbo run build --filter=@yapp-plus/web --dry=json | jq '.tasks[] | select(.taskId == "@yapp-plus/web#build") | .hash'
env -u VERCEL_ENV VITE_ENABLE_MOIM_PREVIEW=true mise exec -- pnpm --filter @yapp-plus/web build
mise exec -- pnpm --filter @yapp-plus/web start
```

- 첫 두 행의 Turbo 해시가 달라야 한다. 비활성 산출물에서 검수 chunk, 예시 고유 문구와 전용 썸네일이 모두 빠졌는지 개발 산출물과 비교한다.
- 모듈 로드 전에 환경을 고정한다. 운영에서 로그인·로그아웃·세션 조회 불가 각각에 대해 출처가 없거나 `source=community`인 패널·상세·작성·인증 상세·수정 및 잘못된 주소가 로그인 전환 없이 NotFound인지 확인한다.
- 개발 배포 WebView에서 로그아웃하면 보호 화면이 보이지 않아야 한다. 브라우저 검수 중 모임 API 요청과 파일 전송이 없고 다른 개발 화면에 새 접근 권한이 생기지 않아야 한다.

## 브라우저와 기기 (FR-002부터 FR-006까지)

1. [개발 웹 모임 탭](https://yapp-plus-web-dev.yappplus-official.workers.dev/dining?tab=moim)을 직접 연다. 뒤풀이 요청이 0건인지 확인한다. 로그인한 앱에서 뒤풀이 첫 선택 후 조회와 필터 복원을 확인한다.
2. 전체·소모임·번개를 전환한다. 전체와 번개에서 번개 카드를 누르고 번개 필터에서 만들기를 반복해도 안내가 하나만 보이고 URL·스크롤이 유지돼야 한다. 뒤풀이·홈으로 이동하면 버튼과 안내가 사라져야 한다.
3. Dev TestFlight에서 소모임 필터 → iOS 아키텍처 소모임 → 활동 인증 순으로 열고 가상 사진과 본문을 등록한다. 좋아요, 댓글 작성·수정·삭제, 인증 수정 후 목록 재진입과 삭제 후 복귀를 확인한다.
4. 탭과 [검수 패널](https://yapp-plus-web-dev.yappplus-official.workers.dev/dev/moim)에서 각각 기존 인증 상세를 연다. 새로고침·새 창·뒤로가기·앞으로가기에서 출처별 부모를 확인한다. 삭제된 글과 잘못된 ID의 복귀 링크도 확인한다.
5. 패널의 빈 예시·초기화와 기본 참여자 복원을 확인한다. 로그아웃 후 이전 사진과 반응이 남지 않아야 한다.
6. 일반 TestFlight와 운영 웹에서 준비 안내, 검수 주소 차단, 기존 뒤풀이 동작을 확인한다.

320px·393px와 라이트·다크에서 하단 메뉴·safe-area·스낵바·버튼 겹침, 키보드 포커스, 스크린 리더 이름, 터치와 iOS 스와이프를 확인한다.
배포 SHA, 앱 빌드와 실제 연결 환경, 화면 근거, 새 실행·Turbo 캐시·미검증 항목을 구분한다. 가상 입력만 사용한다.
