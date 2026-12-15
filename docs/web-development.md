# 웹 작업 가이드

`apps/web`에서 화면을 작성하는 디자이너·개발자·AI를 위한 가이드입니다. 제품 목적과 대상은
[제품 맥락](./mission.md), 공통 프론트엔드 원칙은 [프론트엔드 개발 가이드](./frontend-development.md),
설치·실행과 기술 구성은 [README](../README.md)를 참고합니다.

회원 앱의 페이지 경로·화면 상태 분류와 쿼리스트링 정책은
[라우팅과 URL 상태 규칙](./web-routing.md)에서 확인합니다. 해당 문서는 구현 완료 범위와 후속 기능 정책,
검증 결과를 구분합니다.

## 적용 상태

회원 앱은 Vite SPA와 Stackflow Activity로 구성합니다. Vite HTML·Stackflow 진입점은
`apps/web/stackflow`, 화면 코드는 `apps/web/src/pages`, Provider·전역 스타일·공통 페이지
레이아웃은 `apps/web/src/app`에 있습니다. 홈·일정·공지·마이페이지는 하나의 Tabs Activity 안에서
하단 메뉴를 공유하고, 상세·인증 화면은 독립 Activity로 이동합니다. 직접 URL 진입은 route의
`defaultHistory`로 부모 흐름을 복원합니다.

로컬 개발에서는 홈의 개발용 링크와 `/dev/routes`에서 전체 화면을 확인할 수 있습니다. 프로덕션
빌드에서는 개발용 목록에 404를 반환하며, 미정의 주소에는 공통 404 안내와 홈 링크를 제공합니다.

적용 대상은 사용자 웹 앱입니다. 관리자·모바일 앱의 폴더 구조를 이 문서에 맞춰 변경하지
않습니다.

## 선택적으로 적용하는 FSD

FSD의 `app`, `pages`, `features`, `shared`를 사용합니다. 화면 단위로 작업을 시작하고 실제
재사용이 확인되면 분리합니다. `widgets`, `entities`는 도입하지 않습니다.

| 위치                           | 역할                                                    |
| ------------------------------ | ------------------------------------------------------- |
| `apps/web/stackflow`           | Vite HTML 진입점, Stackflow Activity와 URL·history 구성 |
| `apps/web/src/app`             | Provider, 전역 초기화, 공통 레이아웃과 스타일 연결      |
| `apps/web/src/pages/<화면>`    | 화면과 해당 화면에서만 사용하는 코드                    |
| `apps/web/src/features/<기능>` | 여러 화면에서 재사용하는 사용자 행동                    |
| `apps/web/src/shared`          | 웹 내부에서 공유하는 도메인 비의존 코드                 |
| `packages/ui`                  | SEED 기반 공용 UI와 스타일·폰트·테마 계약               |
| `packages/api`                 | 공용 API 계약과 클라이언트                              |
| `packages/app-bridge`          | WebView와 네이티브 사이의 브리지 계약                   |

`pages/home`처럼 하나의 화면이나 기능을 묶는 폴더를 **슬라이스**라고 합니다.
슬라이스 안에서는 `ui`, `model`처럼 코드의 역할에 따라 폴더를 나눕니다.
`app`과 `shared`는 화면별 슬라이스를 만들지 않고 역할별로 구성합니다.

### 현재 구조

```text
apps/web/
├── stackflow/
│   ├── index.html
│   └── src/
│       ├── main.tsx
│       ├── stack.tsx
│       └── activities/       # FSD 화면을 Stackflow Activity로 연결
└── src/
    ├── app/
    │   ├── providers.tsx
    │   ├── global.css.ts
    │   ├── navigation/ # Stackflow 링크·뒤로가기·URL 보정
    │   └── layouts/
    │       ├── page-shell.tsx
    │       ├── page-shell.css.ts
    │       ├── tabs-layout.tsx
    │       ├── bottom-navigation.tsx
    │       ├── detail-layout.tsx
    │       └── auth-layout.tsx
    ├── pages/
    │   ├── home/
    │   │   ├── index.ts
    │   │   └── ui/
    │   │       ├── home-page.tsx
    │   │       └── home-page.test.tsx
    │   └── …           # 나머지 페이지도 개별 슬라이스로 구성
    └── shared/
        └── ui/
            └── page.css.ts
```

`stackflow/src/stack.tsx`가 URL과 Activity를 연결하고, `src/app`은 앱의 전역 구성을
담당합니다. Activity는 `src/pages`의 공개 `index.ts`를 통해 화면 슬라이스를 조합합니다.

`TabsLayout`은 `PageShell`과 하단 메뉴를 조합합니다. 탭 panel은 SEED `lazyMount`로 첫 방문까지
지연하고 이후 마운트를 유지해 입력·DOM·스크롤을 보존합니다.
하단 메뉴와 본문은 controlled SEED Tabs로 연결합니다. 클릭의 URL 탐색은 `TabLink`가 소유하고,
방향키·Home·End 선택은 `TabsActivity`의 `replaceStep`으로 연결합니다. 선택 상태의 기준은
Stackflow step params이며 별도 로컬 선택 상태를 만들지 않습니다. 링크에는 href와 수정키 클릭
동작을 유지하고, 선택된 탭과 본문은 `tab`·`tabpanel` 관계로 연결합니다. 알림 화면의 하단 메뉴는
선택된 탭 없이 일반 복귀 링크를 제공합니다.

하단 탭 이동은 애니메이션 없이 즉시 선택을 바꿉니다. 헤더와 하단 메뉴는 고정하고 각 패널이
스크롤을 소유합니다. 비활성 본문은 즉시 `inert`로
전환합니다. 탭 본문 Query는 마운트를 유지해 cache 무효화와 window focus 재조회 정책을 그대로
적용합니다. 화면 활성 상태와 탭 선택을 결합한 `ScreenActiveContext`로 무한 목록 observer만
해제합니다. 복귀 시 stale 재조회와 오류 복구 정책을 유지합니다.
게시판처럼 한 화면 안의 분류 탭은 본문을 움직이지 않고 하단 인디케이터만 전환합니다.
`fixed` 다이얼로그는 Portal로 렌더링해 페이지 레이아웃에 종속되지 않게 합니다.
테스트에서는 탭 탐색·활성 상태를 검증하고, 실제 스크롤 배치는 브라우저와 WebView에서 별도로
확인합니다.

공지 상세·출석·설정 Activity는 `DetailLayout` 또는 `PageShell`을 조합합니다. `AuthLayout`은
`PageShell`의 `plain` 옵션을 사용해 YAPP+ 문구와 구분선 없이 흰색 배경으로 표시합니다. 가입
정보 입력(`/signup`)과 승인 상태(`/signup/status`) 화면에만 헤더에 아이콘 뒤로가기를 표시하고,
이력이 없으면 `/login`으로 돌아갑니다. 가입 흐름 화면의 본문·하단 CTA 배치는
`shared/ui/step-screen.css.ts`를 사용합니다. 헤더와 safe-area는 AppScreen과 셸에서 한 번만
적용하고 페이지 본문에 중복 적용하지 않습니다. 여러 준비 중 페이지의 도메인 비의존 스타일은
`shared/ui/page.css.ts`를 사용합니다.

`PageShell`은 상위 Activity가 제공한 가용 높이 안에서 헤더·본문·하단 액션을 grid row로
나눕니다. 하단 액션은 자신의 safe-area 여백을 별도로 더하지 않고 셸의 padding을 사용합니다.
긴 본문만 스크롤하게 하며, 홈 인디케이터를 위한 임의의 고정 빈 여백을 새 화면에 추가하지
않습니다.

## 오류 복구와 인증 전환

회원 웹의 오류 정책은 [회원 웹 오류 경계 명세](../specs/028-member-error-boundaries/spec.md)를
단일 기준으로 삼습니다. 화면의 완료된 일반 Query 오류는 `useThrowQueryError`로 가까운
`LocalErrorBoundary`에 전달해 해당 영역을 `ErrorState`로 교체합니다. 숨김 Activity로 복귀해도
오류 fallback을 자동으로 reset하거나 요청하지 않으며, 사용자의 재시도나 조회 대상 변경만 복구를
시작합니다. `QueryBoundary`와 `ScreenQueryBoundary` 같은 범용 호환 래퍼를 새로 사용하지 않습니다.

기존 목록의 다음 페이지 일반 오류만 예외로 항목을 유지하고 해당 목록의 수동 재시도를 제공합니다.
최종 `ApiError(401)`은 일반 fallback으로 표시하지 않습니다. Query의 기존 토큰 갱신·재전송 뒤에도
남은 401과 업무 Mutation의 401은 `AuthErrorBoundary`와 AccountScreen이 보호 콘텐츠를 차단하고
Login으로 이동하게 합니다. Mutation에서 토큰 갱신이나 자동 재제출을 시작하지 않으며, 일반 제출
오류·입력·낙관적 롤백·결과 불명은 현재 폼 또는 화면이 소유합니다.

새 `features` 슬라이스와 `shared` 하위 모듈은 실제 사용처가 생길 때 생성합니다. 빈 레이어·역할별 폴더·슬라이스 그룹을
미리 만들지 않습니다.

## 파일을 어디에 둘지 결정하기

새 화면은 `pages/<화면>/ui`에서 시작합니다. 화면 전용 카드·섹션·폼도 같은 `ui`에 둡니다.
화면이 길어져 컴포넌트 파일을 나누는 것만으로 새 feature가 필요해지지는 않습니다.

| 작성할 코드                            | 배치 기준                                        |
| -------------------------------------- | ------------------------------------------------ |
| 화면과 화면 전용 컴포넌트              | 해당 페이지의 `ui`                               |
| 컴포넌트 스타일                        | 컴포넌트 옆의 `.css.ts`                          |
| 컴포넌트 테스트                        | 대상 파일 옆의 `.test.tsx`                       |
| 화면·기능 전용 상태, 타입, 샘플 데이터 | 해당 슬라이스의 `model`                          |
| 순수 계산·변환 함수                    | 해당 슬라이스의 `lib`                            |
| 화면·기능 전용 API 연결                | 해당 슬라이스의 `api`, 기존 공용 클라이언트 사용 |
| 슬라이스 전용 설정                     | 필요한 경우 해당 슬라이스의 `config`             |

다른 화면에서도 같은 사용자 행동을 재사용하면 `features/<기능>`으로 분리합니다. 예를 들어
사전 출결보고를 여러 화면에서 같은 흐름으로 사용하게 되면 feature로 분리할 수 있습니다.
이는 배치 판단을 위한 예시이며 해당 기능을 지금 추가한다는 뜻은 아닙니다.

도메인에 의존하지 않는 코드가 웹 내부에서 반복되면 `shared/ui`, `shared/lib` 등 해당 역할에
배치합니다. 특정 화면이나 사용자 행동을 알아야 동작하는 코드를 단지 여러 곳에서 쓴다는 이유로
`shared`에 넣지 않습니다.

앱을 넘어 공유하는 코드는 루트 [작업 지침](../AGENTS.md#모노레포-경계)의 공용화 기준을 따릅니다.
기존 SEED 컴포넌트와 공용 API·브리지 코드는 각 패키지의 공개 진입점으로 사용하고 웹의
`shared`에 복제하지 않습니다.

## import와 공개 진입점

의존성은 `app → pages → features → shared` 방향으로 흐릅니다. 상위 레이어는 필요한 하위
레이어를 직접 사용할 수 있습니다. 페이지에서 `shared`를 쓰기 위해 빈 feature를 만들 필요는
없습니다. Stackflow Activity는 `src/app`의 전역 구성과 `src/pages`의 화면을 연결합니다.

- `pages`·`features`에서 같은 레이어의 다른 슬라이스를 직접 import하지 않습니다.
  서로 다른 슬라이스를 조합해야 하면 상위 레이어에서 조합합니다.
- 슬라이스 외부에서는 해당 슬라이스의 `index.ts`를 사용합니다. `ui`·`model` 내부 파일을
  직접 import하지 않습니다.
- 같은 슬라이스 안에서는 상대 경로를 사용합니다. 자신의 `index.ts`를 거쳐 다시 가져오지 않습니다.
- `index.ts`는 외부에서 필요한 컴포넌트·타입만 명시적으로 export합니다. `export *`로 내부를
  모두 공개하지 않습니다.
- 클라이언트에서 사용하는 진입점에 서버 전용 모듈을 섞지 않습니다. 둘을 함께 제공해야 할 때만
  서버 전용 진입점을 분리합니다.
- `app`·`shared`의 역할별 모듈은 순환 참조 없이 조합할 수 있습니다. `shared` 전체를 묶는 배럴은
  만들지 않고 필요한 모듈 경로로 가져옵니다.
- 다른 앱의 코드를 직접 import하지 않습니다. 패키지는 `@yapp-plus/ui`처럼 공개 진입점을 사용합니다.

다음은 현재 홈의 연결 방식입니다. `@/*` alias는 `apps/web/src/*`를 가리킵니다.

```tsx
// apps/web/stackflow/src/activities/legacy.tsx
import { HomePage } from '@/pages/home';
```

```ts
// apps/web/src/pages/home/index.ts
export { HomePage } from './ui/home-page';
```

홈과 마이페이지의 기본 본문·바로가기 스타일은 `shared/ui`에서 가져옵니다.
화면 전용 스타일이 필요해지면 해당 슬라이스의 `ui`에 작성합니다.

## 화면 노출과 사용자 행동 로깅

먼저 [회원 앱 이벤트 계약](../specs/031-member-posthog/contracts/events.md)에서 발생 조건과
허용 속성, 생략할 값을 확인합니다. 같은 이름의 이벤트라도 인앱 알림 클릭과
[푸시 도달 추적](../specs/040-push-conversion-analytics/contracts/events.md)은 수집 경로가 다릅니다.

### 이벤트 정의와 화면 노출

페이지 전용 이벤트는 `pages/<화면>/model`에 둡니다. 순수 함수의 반환 타입에 이벤트 이름과
필수 속성을 명시합니다. 입력은 이미 검증된 조회 결과에서 필요한 필드만 받습니다.
뒤풀이 상세에서는 서버의 조사 상태를 그대로 쓰고, 알 수 없는 진입 경로는 생략합니다.

```ts
type DiningExposureInput = Required<Pick<AppAfterpartyDetailResponse, 'afterpartyId' | 'state'>>;
type DiningViewedEvent = {
  name: 'dining_viewed';
  properties: { dining_id: string; survey_status: DiningExposureInput['state'] };
};

function createDiningViewedEvent(dining: DiningExposureInput): DiningViewedEvent {
  return {
    name: 'dining_viewed',
    properties: { dining_id: String(dining.afterpartyId), survey_status: dining.state },
  };
}

function useDiningExposure(dining: DiningExposureInput) {
  useScreenExposure(() => createDiningViewedEvent(dining));
}
```

화면에서는 조회 성공과 오류 처리가 끝난 위치에 `useDiningExposure(query.data)`를 연결합니다.
`useScreenExposure`가 화면 활성 상태와 앱 전면 상태를 구독합니다. 같은 구간의 재조회는
추가로 기록하지 않고, 다음 노출에서 최신 입력을 읽습니다. 화면별로 구독이나 중복 방지용
상태를 만들지 않습니다. 일정의 정상 빈 목록은 노출에 포함합니다. 출석 점수가 미제공인 경우처럼
노출 조건을 충족하지 않으면 훅을 조건부로 호출하지 말고 `useScreenExposure(null)`을 사용합니다.

### 사용자 동작 연결

사용자 동작은 모델 훅에서 전송 함수를 연결하고 화면에서 기존 핸들러 자리에 전달합니다.
출석 규칙은 Dialog가 열릴 때만 기록합니다.

```ts
function useAttendanceRulesAnalytics() {
  const client = useQueryClient();
  return (open: boolean) => {
    if (open) {
      captureAnalyticsEvent(client, createAttendanceRulesViewedEvent());
    }
  };
}
```

```tsx
const handleOpenChange = useAttendanceRulesAnalytics();
return <DialogRoot onOpenChange={handleOpenChange}>{children}</DialogRoot>;
```

알림함처럼 반복되는 항목은 목록에서 훅을 한 번 호출하고 실제 링크의 클릭에만 연결합니다.
화면에서 SDK를 직접 호출하거나 전송 결과를 기다려 탐색하지 않습니다. 전송 실패는
`captureAnalyticsEvent`에서 격리합니다. 분석용 추가 조회, 응답 객체 전체 복사, 개인 정보나
본문 전달을 피하고 `shared`에서 페이지의 이벤트 타입을 가져오지 않습니다.

### 수집 검증

속성 변환은 순수 함수의 결과 전체를 비교합니다. 시점과 횟수는 화면 테스트에서 렌더링 전에
해당 Provider와 같은 `QueryClient`에 수집 함수를 주입해 확인합니다.

```tsx
const client = createAppQueryClient();
const events: AnalyticsEvent[] = [];
configureAnalyticsCapture(client, (event) => events.push(event));
render(
  <QueryClientProvider client={client}>
    <AttendanceRulesDialog>
      <button type="button">출석 규칙 안내</button>
    </AttendanceRulesDialog>
  </QueryClientProvider>,
);
const user = userEvent.setup();
await user.click(screen.getByRole('button', { name: '출석 규칙 안내' }));
await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: '확인' }));
expect(events).toEqual([{ name: 'attendance_rules_viewed', properties: { source: 'my' } }]);
```

노출은 미준비·재조회·활성화·전면 복귀 순서로, 클릭은 실제 동작 전후로 횟수를 확인합니다.
전송 함수가 예외를 던지는 경우에도 Dialog 조작과 링크 이동이 완료되는지 검증합니다.

## Stackflow 탐색 계약

`stackflow/src/stack.tsx`의 Activity route와 typed params가 URL·fallback 계약의 단일 진실
공급원입니다. 새 화면을 추가할 때는 Activity 컴포넌트, route와 params를 함께 등록하고 직접 진입에
부모 흐름이 필요하면 `defaultHistory`를 선언합니다. path를 Activity로 다시 해석하는 별도 mapper나
Next.js 호환 router를 만들지 않습니다.

- 일반 선언형 이동은 `ActivityLink`, 명령형 이동은 typed `useFlow`를 사용합니다.
- 하단 메뉴는 `TabLink`와 `replaceStep`으로 현재 Tabs Activity를 갱신합니다. 탭 이동은 browser
  history에 쌓지 않고 애니메이션을 실행하지 않습니다.
- 일반 Activity의 push·replace·pop은 AppScreen의 플랫폼별 전환을 사용합니다. `animate: false`는
  여러 동작을 하나의 탭 전환으로 합치는 등 의도가 명확한 경로에만 사용합니다.
- URL로 복원해야 하는 조회 조건은 Activity params에 포함합니다. history-sync가 기록을 완료한 뒤
  canonical URL을 조정해야 할 때만 `src/app/navigation` 훅 또는 Stackflow plugin 안에서
  `window.history`를 직접 수정합니다.
- 가입은 Signup Activity의 step history만 URL 이력에 기록합니다. 이름 제출은 `phone` step을
  추가하고, phone step의 헤더·browser back은 name step으로 복귀합니다. 이름·전화번호 초안은
  같은 SignupPage 폼 인스턴스에만 두며 직접 `/signup` 진입과 새로고침에서는 name부터
  시작합니다.
- 뒤로가기는 `useActivity().isRoot`로 판단해 부모가 있으면 `useFlow.pop`, root이면 명시적
  fallback으로 `replace`합니다. 직접 진입의 부모 흐름은 route의 `defaultHistory`로 복원하고
  별도 browser history 추적기를 두지 않습니다. Native가 부모 Activity를 중복 생성하지 않도록 합니다.
- Alerts에서 Tabs로 복귀할 때는 `pop` 뒤 해당 Stack의 `useHistoryTick` 큐에서 `replaceStep`을
  실행합니다. 전역 변수에 탐색 callback을 보관하지 않습니다.
- history-sync 1.11.2는 같은 Activity에 대응하는 첫 route로 URL을 생성하므로, 다중 탭 경로의
  `useTabsUrl` 보정은 유지합니다. 이 보정과 trailing slash 정규화 외에는 직접 history를 수정하지 않습니다.

화면별 swipe 차단은 화면 정책, reduced motion, 플랫폼 정책의 OR 조건입니다. iOS 일반 화면만
edge swipe를 허용하고 입력 손실 위험이 있는 화면, reduced motion, Android와 일반 web에서는
차단합니다. 화면 prop을 생략했다고 플랫폼 정책을 `undefined`로 덮어쓰지 않습니다.

Tabs Activity의 panel은 SEED가 첫 방문 이후 마운트를 유지합니다. 비활성 탭의 일반 Effect는
자동으로 정리되지 않습니다. timer, subscription과 전역 event listener를 추가할 때는
`ScreenActiveContext`가 활성일 때만 연결하고 비활성 전환 시 cleanup으로 해제합니다.

## 명명과 스타일

- 파일·폴더는 `home-page.tsx`, `report-attendance`처럼 kebab-case로 작성합니다.
- 컴포넌트는 `HomePage`처럼 PascalCase, 훅은 `use` 접두사로 작성합니다.
- 일반 컴포넌트와 Activity는 named export를 사용합니다.
- 스타일은 기존 vanilla-extract와 SEED 토큰을 사용합니다. 새 스타일 도구나 자체 디자인 토큰
  체계를 추가하지 않습니다.

## 화면 작업 시작 순서

화면을 시작하기 전에 [제품 맥락](./mission.md)에서 대상 사용자와 기능 범위를 확인하고,
연결된 기획 원문에서 화면 정책과 필요한 상태를 확인합니다. 그 다음 아래 순서로 작업합니다.

1. `apps/web/src/pages/<화면>/ui`에 화면 진입 컴포넌트를 만듭니다.
2. 이미 `packages/ui`에 있는 공용 컴포넌트와 SEED 토큰을 먼저 조합합니다.
3. 화면 전용 스타일과 테스트를 컴포넌트 옆에 둡니다.
4. 다른 화면에서도 같은 사용자 행동이 필요해졌을 때만 `features/<기능>`으로 분리합니다.
5. 작업 중인 화면을 웹 브라우저와 WebView에서 확인하고 관련 테스트·웹 타입 검사를 실행합니다.

현재 웹 앱을 단독으로 실행하려면 저장소 루트에서 다음 명령을 사용합니다.

```sh
mise exec -- node --run dev:web
```

페이지를 추가할 때는 `apps/web/src/pages/<화면>`에 화면을 작성하고, `stackflow/src/stack.tsx`에
Activity의 typed params, URL과 `defaultHistory`를 등록합니다. 하단 메뉴나 인증 화면의 공통
레이아웃은 `src/app/layouts`에서 조합하고, Activity에서는 화면 슬라이스의 공개 `index.ts`만
가져옵니다.

## SEED와 공용 UI 사용

웹 화면에서는 `@yapp-plus/ui`의 공개 진입점을 먼저 확인합니다. 같은 컴포넌트를 화면마다
직접 감싸거나 `@seed-design/react` 구현을 복사하지 않습니다. 공용 컴포넌트가 필요하지만
아직 패키지에 없다면 화면 안에서 임시로 복제하지 말고, 실제 소비자가 둘 이상인지 확인한 뒤
`packages/ui` 작업으로 분리합니다.

현재 공개된 버튼은 다음처럼 사용합니다. 폼을 제출하지 않는 버튼에는 `type="button"`을
명시하고, 로딩 중 클릭을 막아야 하면 `loading`과 `disabled`를 함께 전달합니다.

```tsx
import { ActionButton } from '@yapp-plus/ui';

<ActionButton type="button" variant="brandSolid" loading={isLoading} disabled={isLoading}>
  계속
</ActionButton>;
```

SEED 컴포넌트가 필요할 때는 [공식 React 컴포넌트 문서](https://seed-design.io/react/components)와
소유 위치의 `seed-design.json`을 확인합니다. 둘 이상의 앱이 사용하는 일반 UI 스니펫은
`packages/ui`에 추가하고 공개 진입점으로 제공합니다. Stackflow `AppScreen`처럼 웹 앱의 탐색
의존성에 결합된 스니펫은 `apps/web/seed-design`에 두며, 단일 앱 때문에 `packages/ui`에 Stackflow
의존성을 추가하지 않습니다.

CLI 생성 결과는 React 19 계약과 기존 공개 API를 덮어쓰지 않는지 diff를 검토합니다. 토큰은
`@seed-design/css/vars`와 기존 vanilla-extract 스타일을 사용하며 임의의 색상·간격 상수를 새로
만들지 않습니다.

## 브라우저와 WebView 확인

`apps/web`은 일반 브라우저와 `apps/mobile`의 WebView에서 같은 화면을 렌더링합니다.
브라우저 전용 전역 객체나 모바일 앱 내부 파일을 화면에서 직접 import하지 않습니다. 네이티브
기능이 필요하면 `@yapp-plus/app-bridge`의 공개 web 진입점과 기존 Provider를 확인합니다.

모바일 화면에서 다음을 확인합니다.

- safe-area 안쪽에 콘텐츠가 배치되는지
- 작은 화면에서 가로 스크롤이나 텍스트 잘림이 없는지
- 키보드·터치 입력과 `:focus-visible` 상태가 동작하는지
- 시스템 라이트·다크 모드에서 SEED 색상 토큰의 대비가 유지되는지

탐색 변경은 자동 테스트에서 URL·query·browser back·`defaultHistory`와 탭 상태 복원을 확인합니다.
iOS Simulator에서는 일반 화면과 입력 화면의 edge swipe, 회전과 safe-area를 확인합니다. 실제 iOS
기기와 Android Native에서만 확인할 항목은
[WebView와 Native 탐색 계약](./webview-navigation-contract.md)의 검증 책임 구분을 따릅니다.

화면 정책에 없는 로딩·오류·빈 상태를 임의로 확정하지 않습니다. 필요한 상태가 불분명하면
기획 원문에 질문을 남기고, 구현에서는 확인된 상태와 기존 컴포넌트 계약만 반영합니다.

## AI와 함께 작업할 때

AI에게 화면 구현을 맡길 때는 [제품 맥락](./mission.md), 이 가이드, 관련 기획 링크와
참고할 기존 화면 경로를 함께 제공합니다. 요청에는 화면 경로, 사용 가능한 공용 컴포넌트,
확인된 상태, 실행할 검증 명령을 적습니다.

AI가 만든 변경은 다음 순서로 확인합니다.

1. 새 파일이 올바른 페이지 슬라이스에 있고 import 방향을 지키는지 확인합니다.
2. `@yapp-plus/ui`와 SEED 토큰을 사용하며 임의의 UI·토큰 복제가 없는지 확인합니다.
3. 화면 테스트와 브라우저 확인으로 핵심 문구·접근성 이름·레이아웃을 확인합니다.
4. 관련 테스트와 웹 타입 검사를 실행하고 새 실행·캐시 재사용을 구분합니다. pre-push는 기존 전체
   타입 검사만 실행하고 전체 `check`·`build`는 CI에서 확인합니다. 로컬 전체
   검사는 광범위한 변경이나 CI 실패 재현에 필요할 때만 실행합니다.

AI에게 제품 정책이나 출시 범위를 추측하게 하지 않습니다. 확인되지 않은 상태·API·공용
패키지를 만들지 말고, 불확실한 부분은 구현 전에 표시하도록 요청합니다.

## 참고 자료

- [선택적 FSD 구성 참고 저장소](https://github.com/YAPP-Github/28th-Web-Team-4-FE/blob/main/docs/architecture.md)
- [SEED Design React 컴포넌트](https://seed-design.io/react/components)
- [SEED Design React 설치](https://seed-design.io/react/getting-started/installation/manual)

위 자료를 바탕으로 이 저장소의 모노레포와 SEED 구성에 맞춰 규칙을 정했습니다.
참고 저장소의 공용 UI·API 배치를 그대로 복사하지 않습니다.

웹 개발 명령은 Doppler `yapp-plus/dev`의 공개 API 설정을 주입합니다. 빌드 설정과 환경 전환은
[Doppler 앱 연결](../specs/032-environment-delivery/doppler-app-config.md)을 따릅니다.
