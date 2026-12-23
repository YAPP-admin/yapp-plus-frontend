# 로컬 개발과 검증

[시작하기](../README.md#시작하기)에서 의존성 설치와 Doppler 연결을 마친 뒤 저장소 루트에서 실행합니다.
Node.js 버전은 `mise.toml`, pnpm 버전은 `package.json`의 `packageManager`에 고정합니다.
Corepack은 사용하지 않습니다.

## 워크스페이스

앱과 내부 패키지는 각 `package.json`의 `workspace:*` 의존성으로 연결합니다. Turbo의
`^build`, `^lint`, `^test`, `^typecheck`는 이 관계에 따라 의존 패키지의 작업을 먼저 실행합니다.
공통 외부 의존성 버전은 `pnpm-workspace.yaml`의 catalog에서 관리합니다.

## 명령어

루트 스크립트는 `node --run <script>`로 실행합니다. mise가 셸에서 활성화되지 않았다면 앞에
`mise exec --`를 붙입니다. 의존성 설치·변경과 `pnpm --filter`, `pnpm exec`에는 pnpm을 사용합니다.

| 명령어                   | 설명                                                 |
| ------------------------ | ---------------------------------------------------- |
| `node --run dev`         | 웹·관리자·모바일·웹훅 개발 서버 시작                 |
| `node --run dev:web`     | Doppler 개발 설정으로 웹 앱 시작                     |
| `node --run dev:admin`   | Doppler 개발 설정으로 관리자 앱 시작                 |
| `node --run build`       | [빌드 환경](./deployment.md#로컬-빌드)에서 전체 빌드 |
| `node --run commitlint`  | 커밋 메시지 규칙 검사                                |
| `node --run format`      | Oxfmt가 지원하는 파일 포맷팅                         |
| `node --run lint`        | Oxlint로 앱과 패키지 검사                            |
| `node --run typecheck`   | 워크스페이스 TypeScript 타입 검사                    |
| `node --run test`        | 워크스페이스 테스트 실행                             |
| `node --run expo:doctor` | Expo 앱 설정 검증                                    |
| `node --run storybook`   | 공용 UI Storybook 개발 서버 시작                     |
| `node --run check`       | 포맷, 린트, 타입 검사, 테스트 품질 게이트 실행       |

`dev`는 각 앱의 개발 서버를 함께 시작합니다. 회원 웹과 관리자 웹에 Doppler 설정을 자동으로
연결하려면 `dev:web`과 `dev:admin`을 사용합니다. 개발용 API 모킹 설정은
[회원 웹](../apps/web/README.md)과 [관리자 웹](../apps/admin/README.md)에서 확인합니다.

## Git 훅과 검사

[Lefthook](../lefthook.yml)은 커밋 전에 스테이징한 파일 중 지원 대상에 포맷과 린트 검사를 적용합니다.
Oxlint는 `oxlint-tsgolint`의 타입 기반 규칙과 React Compiler 검증 규칙을 함께 사용합니다.

로컬 `commit-msg` 훅은 `<type>(<scope>): <subject>` 형식으로 커밋 메시지를 검사합니다.
scope는 생략할 수 있습니다. 예를 들어 `feat(web): 로그인 화면 추가`, `ci: GitHub Actions 설치 안정화`가
유효합니다. 훅이 없거나 건너뛴 경우 이 검사는 실행되지 않습니다.

푸시 전에는 `node --run typecheck`만 실행합니다. 변경과 관련된 테스트는 작업 중 직접 실행하며,
CI에서 전체 포맷·린트·타입·테스트와 빌드를 확인합니다.

## Storybook

공용 UI와 회원 웹의 Storybook은 별도 서버입니다. 제품 앱 개발 서버와 독립적으로 실행합니다.

| 대상    | 명령어                                   | 포트 |
| ------- | ---------------------------------------- | ---- |
| 공용 UI | `node --run storybook`                   | 6006 |
| 회원 웹 | `pnpm --filter @yapp-plus/web storybook` | 6007 |

공용 UI의 정적 빌드는 전체 빌드에 포함됩니다. [게시된 Storybook](https://yapp-admin.github.io/yapp-plus-frontend/)과
[게시 절차](./deployment.md#storybook)를 참고하세요.

## Seed Design

이 저장소는 당근의 공식 Seed Design 스킬과 React 패키지를 사용합니다. 저장소 루트에서 다음
명령으로 같은 스킬을 설치할 수 있습니다.

```sh
pnpm dlx skills add https://github.com/daangn/seed-design --skill seed-design
```

`packages/ui/seed-design.json`은 공용 React 스니펫 경로를, `apps/web/seed-design.json`은 웹 앱
전용 Stackflow 스니펫 경로를 정의하며 telemetry를 끕니다. React와 SEED·Stackflow의 지원 버전은
`pnpm-workspace.yaml` catalog와 각 패키지의 peer dependency를 단일 진실 공급원으로 사용합니다.

공용 컴포넌트는 `@yapp-plus/ui`에서 가져옵니다. ActionButton은 Seed의 `loading`과 `disabled`를
독립된 상태로 유지하므로 클릭을 막아야 하는 로딩 사례에서는 두 prop을 함께 전달합니다. Seed
ActionButton은 기본 `type`을 지정하지 않으므로 폼을 제출하지 않는 버튼은 `type="button"`을
명시합니다.

```tsx
import { ActionButton } from '@yapp-plus/ui';

<ActionButton type="button" variant="brandSolid" loading={isLoading} disabled={isLoading}>
  계속
</ActionButton>;
```

각 앱은 문서 진입점에서 Seed base CSS를 먼저 가져오고 공용 앱 스타일을 뒤에 연결합니다.

```ts
import '@seed-design/css/base.css';
import '@yapp-plus/ui/styles';
```

기본 디자인 토큰과 전역 reset은 `packages/ui`가 관리합니다. 패키지의 일반 진입점을 가져오는
것만으로 전역 스타일이 적용되지는 않습니다. web의 `global.css.ts`는
Vite 진입점에서 공용 스타일을 연결하는 파일입니다.

web은 `seedDesignPlugin()`을 Vite에 연결하고, admin은 문서 head에서
`@yapp-plus/ui/seed-theme`의 공식 Manual 시스템 테마 스크립트를 사용합니다. Storybook은 Vite
builder의 `seedDesignPlugin()`으로 preview iframe에 테마 스크립트와 `color-scheme` 메타를
주입합니다.

공용 UI에는 ActionButton과 TextField 등의 스니펫이 있습니다. 아이콘은 Seed 공식 아이콘 패키지
`@karrotmarket/react-monochrome-icon`을 사용하고, Seed 아이콘 래퍼 `Icon`·`PrefixIcon`은
`@yapp-plus/ui`에서 가져옵니다. Seed에 없는 브랜드 로고만 화면에서 SVG로 관리합니다.

둘 이상의 앱에서 사용하는 일반 UI 스니펫은 `packages/ui` 설정으로 추가합니다. Stackflow
`AppScreen`처럼 웹 앱의 탐색 의존성에 결합된 스니펫은 `apps/web` 설정으로 추가하며, 단일 앱
때문에 `packages/ui`에 Stackflow 의존성을 추가하지 않습니다. 생성 결과가 기존 React 19 코드와
공개 API를 덮어쓰지 않는지 diff를 검토하고 새 컴포넌트와 필수 종속 스니펫만 추가합니다.

```sh
pnpm dlx @seed-design/cli@1.7.0 add ui:action-button --cwd packages/ui
pnpm dlx @seed-design/cli@1.7.0 compat --cwd packages/ui
pnpm dlx @seed-design/cli@1.7.0 compat --cwd apps/web
mise exec -- pnpm --filter @yapp-plus/ui test
```

버튼 상태와 테마는 [SEED Design 검증 가이드](../specs/005-seed-design/quickstart.md)와
[검증 결과](../specs/005-seed-design/validation.md)를 참고합니다. 웹 UI·CSS·클라이언트 로직을
변경하기 전에 [Modern Web Guidance 사용법](./modern-web-guidance.md)을 확인합니다.

## iOS 셸

WebView에서 열 HTTPS 주소는 `MOBILE_WEB_URL`로 지정합니다. `APP_VARIANT=dev`에서는 이 값이 필수입니다.
기본 설정으로 로컬 Metro를 실행하고 주소를 생략하면 iOS 시뮬레이터에서 `http://localhost:3000`을 엽니다.
앱 브리지는 기기의 안전 영역을 웹에 전달하고, 웹은 `--safe-area-inset-*` CSS 변수로 사용합니다.

네이티브 디렉터리는 커밋하지 않습니다. Android 앱은 별도 프로젝트에서 개발합니다.
iOS 네이티브 프로젝트가 필요할 때만 다음 명령을 실행합니다.

```sh
pnpm --filter @yapp-plus/mobile exec expo prebuild --platform ios
```

식별자와 EAS 빌드 절차는 [모바일 가이드](../apps/mobile/README.md)에 있습니다.

## API와 명세

[API 생성 가이드](../packages/api/README.md#설치와-재생성)에 따라 `OPENAPI_INPUT`에 서버 명세의 URL
또는 로컬 경로를 지정합니다. 임시 명세는 커밋하지 않습니다.

Spec Kit은 저장소 루트에 초기화되어 있습니다. Git 확장은 설치하지 않아 Conductor 브랜치를 관리하지
않습니다. 작업별 스킬 선택, 기존 명세 재사용과 실기기 QA는 [Spec Kit 사용 가이드](./spec-kit.md)를 따릅니다.
