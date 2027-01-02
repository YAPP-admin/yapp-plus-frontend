# 계측 검증 절차

[실행 계획](plan.md) · [계측 계약](contracts/startup-measurements.md) · [브리지 계약](contracts/screen-ready-bridge.md)

저장소 루트에서 해당 단계의 검사만 실행한다. 아래 제품 테스트와 실측은 구현 이후의 절차다.

## 1단계 문서 검증

```sh
SPECIFY_FEATURE_DIRECTORY=specs/044-webview-startup-monitoring \
  bash .specify/scripts/bash/check-prerequisites.sh --json --require-spec --require-tasks --include-tasks
mise exec -- pnpx oxfmt@0.66.0 --check specs/044-webview-startup-monitoring
```

명세·계획·작업 목록과 조사·상태·계약·검증 문서를 찾을 수 있어야 한다. 내부 링크와 FR-001~009 대응을 확인한다.

## 2~5단계 자동 검증

고정된 Node.js와 pnpm을 사용한다. 의존성이 없으면 `mise exec -- pnpm install --frozen-lockfile`로 준비한다.

```sh
# 2단계
mise exec -- pnpm --filter @yapp-plus/app-bridge test
mise exec -- pnpm --filter @yapp-plus/app-bridge typecheck

# 3단계
mise exec -- pnpm --filter @yapp-plus/mobile exec vitest run src/monitoring src/notifications/notification-bridge.test.ts src/webview-navigation.test.ts

# 4단계
mise exec -- pnpm --filter @yapp-plus/web exec vitest run src/features/auth/model/native-auth.test.ts src/features/auth/model/session.test.tsx src/features/auth/model/operations.test.ts src/app/monitoring/transport.test.ts

# 5단계
mise exec -- pnpm --filter @yapp-plus/web exec vitest run src/shared/lib/monitoring src/pages/home/ui/home-page.test.tsx src/pages/login/ui/login-page.test.tsx stackflow/src/stack.test.tsx

# 2단계는 두 앱 모두, 이후에는 변경한 앱만 검사한다.
mise exec -- pnpm --filter @yapp-plus/mobile typecheck
mise exec -- pnpm --filter @yapp-plus/web typecheck
```

- **공용 계약** — 잘못된 화면, 빈 식별자, 추가 필드, 미지원과 RPC 거부를 확인한다. 구버전 인증 호출 조건은 유지한다.
- **US1** — 모의 시계로 100→650ms, 시작값 0, 시각 누락·역전, 30초 경계를 확인한다.
  리다이렉트, History API 완료 반복, 동일 URL 재로드 후 이전 신호, 문서 실패 후 복구를 재현한다.
- **US2** — 동시 조회, 취소, 응답 검증 실패, 수동 재시도, SDK 시작·종료 예외에서 실제 RPC 횟수와 반환값을 비교한다.
  가상 자격으로 SDK 전송 자료의 구간, `client_type`, 제한된 결과와 민감값 부재를 검사한다.
- **US3** — 정상·빈 홈, 공지 지연, 주차 조회 실패와 복구, 로그인 자동 전환, 인증 오류, 푸시 진입을 재현한다.
  늦은 저장소 초기화, 중복 렌더링, 프레임 사이의 탭 이탈·백그라운드 전환에서 지연 신호가 없어야 한다.
  기존 홈 노출 이벤트는 정상 복귀 시 계속 발생해야 한다.

변경 파일 포맷과 린트, 새로 추가한 인접 테스트를 포함한다. 모바일 설정·의존성이 바뀌면 `node --run expo:doctor`도 실행한다.

## 6단계 iOS 실기기

1. [Dev TestFlight](../../apps/mobile/README.md#dev-testflight) 설치본과 수집이 켜진 개발 웹을 사용한다.
   기기·OS·네트워크·캐시 조건과 실제 앱 버전·빌드·runtime·OTA·웹 release·기준 커밋을 기록한다.
2. 테스트 계정으로 동일한 Wi-Fi에서 프로세스를 종료하고 아이콘을 눌러 실행한다. 녹화에서 아이콘 탭,
   첫 Native 프레임, 웹 표시, 핵심 콘텐츠 표시, 첫 조작 가능 시점을 구분한다. 개인정보가 보이는 영상을 저장소에 넣지 않는다.
3. 일반 홈·세션 없는 홈·로그인 각 5회 이상, 기존 앱과 새 웹 3회 이상을 제안 표본으로 삼는다.
   새 앱과 기존 웹도 확인한다. 오프라인과 재시도, 느린 응답, 백그라운드 복귀, 탭 재방문, 푸시 직접 진입은 별도 재현한다.
4. [모바일 Sentry](https://yapp-0k.sentry.io/explore/traces/?project=4512535891607552)에서
   `environment:development`와 해당 릴리즈를 고르고 계약 표의 op별로 조회한다.
   [회원 웹 Sentry](https://yapp-0k.sentry.io/explore/traces/?project=4512535891542016)는
   `environment:development client_type:webview span.op:bridge.rpc`와 대상 release를 사용한다.
   실제 인덱싱된 필드, 독립 트랜잭션 표시 방식과 최종 조회 링크를 기록한다.
5. 실행 순서와 좁은 시간 범위로 영상을 대조한다. 같은 실행인지 판단할 수 없는 표본은 분리한다.
   아이콘 탭부터 RN 시작까지의 OS 구간과 화면 트랜잭션 시작점 차이를 설명하고 오차를 임의로 보정하지 않는다.
6. `validation.md`에 시나리오별 시도·수신·누락·중복 건수, 개별 시간, p50·p75·p95와 표본 한계를 남긴다.
   전송량·추가 호출·CPU·메모리·오류를 비교하고 검증 불가 항목은 사유와 함께 표시한다.
   새 실행, Turbo 캐시, 미실행을 구분한다. 실제 개선율과 운영 기준값 산출은 후속 작업이다.

TTFD가 누락되면 최초 트랜잭션, TTID 존재, 상태, 시작·종료 시각 순서로 조사한다.
실기기 수신과 운영 필터 적용 릴리즈가 확인되기 전에는 후속 기준값을 확정하지 않는다.
