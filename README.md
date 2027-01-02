![YAPP의 모든 활동을 한곳에서. YAPP+ 회원 앱과 관리자 화면](./.github/assets/readme/cover.png)

# YAPP+

YAPP 구성원은 앱에서 세션 일정을 확인하고 출석합니다. 운영진은 관리자 웹에서 일정을 등록하고 출석 현황을 살펴봅니다.

[제품 소개](./docs/mission.md) · [주요 기능](#주요-기능) · [시작하기](#시작하기) · [개발 문서](#개발-문서)

[![CI](https://github.com/YAPP-admin/yapp-plus-frontend/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/YAPP-admin/yapp-plus-frontend/actions/workflows/ci.yml)
[![Storybook 배포](https://github.com/YAPP-admin/yapp-plus-frontend/actions/workflows/deploy-storybook.yml/badge.svg?branch=main)](https://yapp-admin.github.io/yapp-plus-frontend/)
![React](https://img.shields.io/badge/React-20232A?logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Expo](https://img.shields.io/badge/Expo-000020?logo=expo&logoColor=white)

## 주요 기능

### 이번 주 세션과 출석

일정 탭에서 기수 전체 일정을 살펴보고, 홈에서 이번 주 세션의 장소를 확인합니다.
정규 세션 당일에는 현장에서 안내받은 출석 코드를 입력합니다.

![회원 앱의 일정 목록, 이번 주 세션 카드와 출석 코드 입력 화면](./.github/assets/readme/01-session.png)

### 공지와 나의 활동 기록

게시판에서 세션 안내와 과제를 유형별로 찾아보고, 공지를 열어 준비물을 확인합니다.
마이페이지에서는 내 출석 점수와 출석·지각·결석 횟수를 확인할 수 있습니다.

![게시판의 유형별 공지 목록, 공지 상세와 마이페이지의 출석 현황](./.github/assets/readme/02-activity.png)

### 운영진의 세션 관리

관리자는 기수를 선택해 정규 세션과 팀 세션을 등록합니다. 세션 목록에서 일정과 장소,
출석 현황과 출결 보고 건수를 함께 확인할 수 있습니다.

![관리자 웹에서 기수별 세션을 조회하고 세션별 출석 현황을 확인하는 화면](./.github/assets/readme/03-admin.png)

화면에 표시된 데이터는 개발용 예시입니다.

## 기술 구성

회원 웹과 iOS 셸은 WebView 브리지로 로그인 상태와 기기 정보를 주고받습니다.
회원 웹과 관리자 웹은 같은 UI 컴포넌트와 API 클라이언트를 사용합니다.

```mermaid
flowchart LR
  mobile["iOS 셸"] <-->|WebView 브리지| web["회원 웹"]
  web --> ui["공용 UI"]
  admin["관리자 웹"] --> ui
  web --> api["API 클라이언트"]
  admin --> api
  mobile --> api
  storybook["Storybook"] --> ui
```

| 영역                           | 기술과 역할                                                                               |
| ------------------------------ | ----------------------------------------------------------------------------------------- |
| [회원 웹](./apps/web)          | React, TypeScript, Vite, Stackflow로 화면과 탐색 상태 관리                                |
| [iOS 셸](./apps/mobile)        | Expo, React Native, WebView와 [브리지 계약](./packages/app-bridge)으로 네이티브 기능 연결 |
| [관리자 웹](./apps/admin)      | TanStack Start로 운영 화면과 라우팅 구성                                                  |
| [공용 UI](./packages/ui)       | SEED Design과 vanilla-extract로 구현하고 [Storybook](./apps/storybook)에서 검증           |
| [API](./packages/api)          | OpenAPI에서 Ky 클라이언트와 TanStack Query 옵션을 생성하고 Zod로 응답 검증                |
| [웹훅](./apps/webhooks)        | Hono와 Cloudflare Workers로 Sentry·Linear 이벤트 중계                                     |
| [개발 도구](./packages/config) | pnpm workspace와 Turborepo로 작업을 조율하고 TypeScript·Oxlint 설정 공유                  |
| [배포](./docs/deployment.md)   | GitHub Actions에서 Doppler 설정으로 빌드하고 Cloudflare와 Vercel에 배포                   |

## 시작하기

### 1. 개발 도구와 의존성 설치

[mise](https://mise.jdx.dev/)를 설치한 뒤 저장소 루트에서 실행합니다. Node.js와 pnpm 버전은
저장소 설정을 따릅니다.

```sh
mise install
mise exec -- pnpm install --frozen-lockfile
```

새 worktree에서 신뢰 오류가 나면 `mise.toml`을 검토하고 `mise trust mise.toml`을 실행한 뒤 다시 설치합니다.

### 2. 개발 환경 연결

회원 웹과 관리자 웹에는 [Doppler CLI](https://docs.doppler.com/docs/install-cli)와
`yapp-plus` 프로젝트의 `dev` 접근 권한이 필요합니다. 처음 사용할 때 `doppler login`으로 로그인합니다.
아래 두 명령은 개발 설정을 자동으로 불러옵니다.

### 3. 개발 서버 실행

작업할 앱을 선택해 실행하고 터미널에 표시된 주소를 엽니다. 두 앱을 함께 실행할 때는 터미널을 나눕니다.

```sh
# 회원 웹
mise exec -- node --run dev:web

# 관리자 웹
mise exec -- node --run dev:admin
```

[iOS 앱 실행](./apps/mobile/README.md)과 [공용 UI 개발](./docs/local-development.md#storybook)은 별도 가이드를 참고하세요.

## 제품 정책

제품 동작이나 문구를 변경하기 전에 [공용 정책](https://github.com/YAPP-admin/yapp-plus-policy)을 확인합니다.
새 worktree에서는 저장소 루트에 한 번 내려받습니다. `.policy/`는 Git에서 제외됩니다.

```sh
git clone https://github.com/YAPP-admin/yapp-plus-policy.git .policy
```

작업을 시작할 때 최신 정책으로 갱신합니다.

```sh
git -C .policy pull --ff-only
```

`.policy/README.md`의 키워드 표에서 관련 파일을 찾습니다. 정책 원문은 복사하지 않고
`ATT-03` 같은 정책 ID로 참조합니다.

## 개발 문서

| 작업             | 가이드                                                                                                                                 |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| 개발 환경과 검증 | [명령어와 Git 훅](./docs/local-development.md) · [공통 개발 가이드](./docs/frontend-development.md)                                    |
| 회원 앱          | [웹 작업](./docs/web-development.md) · [웹 라우팅](./docs/web-routing.md) · [WebView 탐색 계약](./docs/webview-navigation-contract.md) |
| 관리자           | [관리자 작업](./docs/admin-development.md) · [라우팅](./docs/admin-routing.md)                                                         |
| 디자인 시스템    | [SEED Design](./docs/local-development.md#seed-design) · [Modern Web Guidance](./docs/modern-web-guidance.md)                          |
| 데이터 연결      | [API 생성과 모킹](./packages/api/README.md) · [Doppler 설정](./specs/032-environment-delivery/doppler-app-config.md)                   |
| 출시와 운영      | [빌드·배포와 문제 해결](./docs/deployment.md) · [iOS 빌드와 업데이트](./apps/mobile/README.md)                                         |
| 명세와 QA        | [Spec Kit 사용 가이드](./docs/spec-kit.md)                                                                                             |
