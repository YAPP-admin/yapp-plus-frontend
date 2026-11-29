# 웹 앱 작업 지침

이 문서는 `apps/web`에서 사용자 웹 화면을 작성할 때 적용합니다. 루트 [작업 지침](../../AGENTS.md)의
언어, 모노레포 경계, 생성 코드, 검증과 Git 규칙을 먼저 따릅니다.

## 시작 전 확인

- 제품 목적과 대상 사용자는 [제품 맥락](../../docs/mission.md)에서 확인합니다.
- 화면 배치와 import 방향은 [웹 작업 가이드](../../docs/web-development.md)에서 확인합니다.
- 화면 정책·상태·출시 범위는 제품 원문과 해당 기능 명세에서 확인합니다.
- `packages/ui`, `packages/api`, `packages/app-bridge`의 공개 진입점을 먼저 확인합니다.

확인되지 않은 제품 정책이나 API를 화면 코드에서 추측하지 않습니다. 현재 작업에 필요하지 않은
레이어와 빈 폴더를 만들지 않습니다.

## 구조와 import

```text
apps/web/
├── stackflow/           # Stackflow Activity와 Vite HTML 진입점
└── src/
    ├── app/             # Provider, 전역 스타일과 초기화
    ├── pages/<화면>/    # 화면 슬라이스
    ├── features/<기능>/ # 실제로 여러 화면에서 재사용하는 사용자 행동
    └── shared/          # 웹 내부의 도메인 비의존 코드
```

새 화면은 `src/pages/<화면>/ui`에서 시작하고 `stackflow/src/activities`에서 Activity로
연결합니다. 화면 전용 스타일·테스트·상태는 해당 슬라이스에 두고, 실제 재사용이 생겼을 때만
`features`나 `shared`로 이동합니다.

의존성 방향은 `app → pages → features → shared`입니다. 페이지와 feature 슬라이스끼리 직접
가져오지 않으며, 슬라이스 외부에서는 공개 `index.ts`를 사용합니다. 다른 앱의 내부 파일을
가져오지 않고 패키지 공개 진입점만 사용합니다.

## Stackflow 탐색

- `stackflow/src/stack.tsx`의 Activity route와 typed params를 URL·fallback 계약의 단일 진실
  공급원으로 사용합니다. 새 화면은 직접 진입 시 필요한 부모 흐름까지 `defaultHistory`로
  선언합니다.
- 일반 화면 링크는 `ActivityLink`, 명령형 이동은 typed `useFlow`를 사용합니다. Next.js 호환
  router, href mapper 또는 별도 navigation adapter를 만들지 않습니다.
- 하단 메뉴는 `TabLink`의 `replaceStep`으로 현재 Tabs Activity를 갱신합니다. 탭 이동은 browser
  history에 쌓거나 Stackflow Activity 전환 애니메이션을 실행하지 않습니다.
- 하단 메뉴와 본문은 controlled SEED Tabs로 연결합니다. 클릭은 `TabLink`, 방향키·Home·End는
  `TabsActivity`의 `replaceStep`이 처리하고 선택 상태는 Stackflow params만 소유합니다.
  SEED 클릭 선택과 링크 탐색을 중복 실행하지 않으며 href·수정키 클릭·패널의 접근성 연결을 유지합니다.
- URL로 복원해야 하는 조회 조건은 Activity params에 포함합니다. `window.history` 직접 수정은
  history-sync와 canonical URL을 조정하는 `src/app/navigation` 훅 또는 Stackflow plugin
  경계에서만 수행합니다.
- 일반 Activity의 push·replace·pop에는 `animate: false`를 지정하지 않고 플랫폼 전환 정책을
  사용합니다. 여러 Stackflow 동작을 하나의 탭 전환으로 합치는 경우처럼 의도가 명확하고 테스트된
  경로에서만 애니메이션을 끕니다.
- 탭 panel은 SEED `lazyMount`로 첫 방문까지 지연하고 이후 DOM·스크롤을 유지합니다.
  비활성 탭은 `ScreenActiveContext`로 observer를 중단합니다. Query는 구독을 유지합니다. 새 timer·전역 event
  listener도 활성 상태에 맞춰 연결하고 cleanup을 제공해야 합니다.

## UI와 실행 환경

공용 UI는 `@yapp-plus/ui`, API는 `@yapp-plus/api`, WebView 기능은
`@yapp-plus/app-bridge/web`의 공개 API를 사용합니다. SEED 토큰과 vanilla-extract 스타일을
사용하고 화면 안에 공용 컴포넌트나 토큰을 복제하지 않습니다.

둘 이상의 앱이 사용하는 일반 SEED 스니펫은 `packages/ui`에 둡니다. Stackflow `AppScreen`처럼
웹 앱의 탐색 의존성에 결합된 스니펫은 `apps/web/seed-design`에 두고, 단일 앱 때문에
`packages/ui`에 Stackflow 의존성을 추가하지 않습니다.

웹 앱은 일반 브라우저와 모바일 WebView에서 함께 실행됩니다. 브라우저 전용 전역 객체를
렌더링 중 바로 읽지 않고, safe-area·터치·키보드·라이트/다크 모드를 확인합니다. 화면별 swipe
차단은 화면 정책, reduced motion, 플랫폼 정책을 합성하며 생략된 prop으로 기존 차단을
해제하지 않습니다. Native 뒤로가기와 deep link 책임은
[WebView와 Native 탐색 계약](../../docs/webview-navigation-contract.md)을 따릅니다.

## 실행과 검증

저장소 루트에서 웹만 실행합니다.

```sh
mise exec -- node --run dev:web
```

작업 중에는 변경 파일 포맷·린트와 인접 테스트를 실행합니다. 단계 리뷰 전에는 웹 타입 검사와
변경한 화면의 사용자 흐름을 확인합니다.

```sh
mise exec -- pnpm --filter @yapp-plus/web exec vitest run <관련-테스트-경로>
mise exec -- pnpm --filter @yapp-plus/web typecheck
```

pre-push는 기존 전체 타입 검사인 `node --run typecheck`만 실행합니다.
전체 `check`·`build`는 CI에서 실행하며 로컬에서는 광범위한 변경이나 CI 실패 재현에 필요할 때만
수행합니다. 번들·라우팅·빌드 설정 변경은 필요에 따라 웹 빌드로 직접 확인합니다.

브라우저에서 핵심 문구와 접근성 이름, 가로 스크롤, safe-area와 테마를 확인하고, 화면 동작을
변경했다면 인접 테스트를 갱신합니다. 탐색 테스트는 URL·query·browser back·fallback과 상태
복원을 검증하고 Stackflow 내부 DOM을 계약으로 삼지 않습니다. Link mock은 `activityName`,
`activityParams` 같은 전용 prop을 소비한 뒤 HTML prop만 DOM에 전달합니다. `dist` 산출물과 도구
생성 파일은 직접 수정하지 않습니다.
