# 최초 실행 계측 계약

[화면 준비 신호](screen-ready-bridge.md) · [상태 전이](../data-model.md) · [검증 절차](../quickstart.md)

## 측정 구간

| 이름                   | 실행 환경과 op                     | 시작 → 종료                                          |
| ---------------------- | ---------------------------------- | ---------------------------------------------------- |
| `webview.start_delay`  | Native · `app.start.webview`       | RN 초기화 시작 → 최초 유효한 문서의 onLoadStart 수신 |
| `bridge.auth.duration` | Web · `bridge.rpc`                 | getSession 호출 직전 → 응답 또는 실패 수신           |
| `home.ready.duration`  | Native · `app.start.ready`         | RN 초기화 시작 → 유효한 홈 준비 수신                 |
| `login.ready.duration` | Native · `app.start.ready`         | RN 초기화 시작 → 유효한 로그인 준비 수신             |
| TTID                   | Native · `ui.load.initial_display` | 화면 트랜잭션 시작 → 첫 표시 프레임                  |
| TTFD                   | Native · `ui.load.full_display`    | 화면 트랜잭션 시작 → 준비 신호를 반영한 표시 프레임  |

준비 시간에는 문서 시작까지의 대기와 이후 작업이 포함된다. 세부 구간을 더하지 않는다.
브리지 호출 시간에는 이미 진행 중이던 세션 복원의 잔여 시간이 포함될 수 있다.
서로 다른 호출의 p75 차이로 브리지 비용을 추정하지 않는다. 분산 추적과 실행별 식별자 연결은 범위 밖이다.

## 시계와 기록 방식

- Native는 `performance.rnStartupTiming?.startTime`과 해당 이벤트 수신 시점의 `performance.now()`를 사용한다.
  경과 시간은 `endMs - startMs`다. 시작값 0은 허용한다. 값이 없거나 유한하지 않거나 끝점이 시작점 이하면 구간을 생략한다.
- Native에서 SDK에 명시적인 Unix 초를 전달할 때는 시작 시 평가한 `Date.now() - performance.now()`를
  두 끝점에 같은 기준으로 더해 초로 변환한다. iOS SDK가 무효화할 수 있는 `performance.timeOrigin`에
  의존하지 않는다. 변환 기준을 얻지 못하면 해당 span을 생략한다. 시작 100ms, 종료 650ms의 경과는 550ms다.
- 초기 모듈은 시각만 저장한다. Expo Router 첫 트랜잭션 시작 후 `startInactiveSpan`에 `parentSpan: null`과
  실제 시작 시각을 넣고 저장한 종료 시각으로 끝낸다. 활성 화면 span을 교체하거나 연장하지 않는다.
  화면 트랜잭션이 없으면 측정 종료 시 독립 span으로 기록하고 App Start의 시작 시각 보정 여부를 검증한다.
- 웹은 해당 런타임의 시계로만 호출 구간을 잰다. 원본 응답 수신 즉시 끝점을 잡고 기존 검증을 거쳐 상태를 분류한다.
  SDK 생성·종료 예외를 각각 격리해 인증 호출을 정확히 한 번 실행하고 원래 반환값과 오류를 보존한다.
- Expo Router의 공개 내비게이션 ref를 Sentry에 등록하고 `enableTimeToInitialDisplay`를 켠다.
  WebView 최초 마운트부터 `TimeToFullDisplay ready`를 연결한다.
  단일 네이티브 화면의 탐색 트랜잭션에는 30초 유휴 제한을 적용해 웹 준비 신호를 기다린다.
  유효한 정상 최초 완료만 준비 상태로 전환한다. SDK 수집 누락은 자체 span의 기록을 막지 않는다.

## 속성과 집계

| 속성              | 허용 값과 사용처                                                                       |
| ----------------- | -------------------------------------------------------------------------------------- |
| `startup.attempt` | `initial`, `retry`, `reload`로 해당 구간의 시도를 구분한다.                            |
| `startup.outcome` | `success`, `failure`, `cancelled`, `timeout`, `interrupted`, `unsupported`, `excluded` |
| `startup.stage`   | `document`, `auth`, `home`, `login` 중 확인된 구간만 지정한다.                         |
| `client_type`     | 기존 웹 scope를 유지한다. WebView 분석은 `webview`만 포함한다.                         |

1. 정상 표본은 유효한 구간의 `initial`과 `success` 조합이다. 홈과 로그인은 이름으로 분리한다.
   재시도·새로고침 성공도 RN 시작 시각을 유지하며 별도 집계한다. 최초 로드 기록은 나중에 실패해도 보존한다.
2. 인증 호출은 유효한 응답이면 성공으로 센다. `ERROR`, `UNAVAILABLE`, 무응답, 잘못된 응답과 일반 거부는 실패,
   명시적 취소는 취소다. 화면 준비 판정은 별도다. 브리지 미지원은 지원 여부가 확인된 경우에만 진단한다.
3. 준비 완료가 확인되지 않으면 준비 시간 span을 만들지 않는다. 기존 Sentry 진단 로그에 고정된 사유와 해당 속성만 남긴다.
   실패는 구간별 최초 한 번, 종료 사유는 실행별 한 번으로 제한한다. 현재 문서의 신호가 없으면 미수신으로 남긴다.
4. 자체 판정은 RN 시작 후 30,000ms 이상을 시간 초과로 정한다. 시간 기준이 없으면 결측을 기록하고
   관찰 시작 30초 뒤 구독만 정리한다. 실제 인증·조회·재시도 제한은 바꾸지 않는다.
5. SDK의 30초 제한은 화면 트랜잭션을 기준으로 별도 검증한다. 실제 표시 span이 있고 상태가 `ok`인 경우만
   정상 표시로 센다. TTID 누락과 `deadline_exceeded`는 구분한다. 표본 수가 다르면 각각의 분모를 표시한다.

신규 속성, span 이름과 로그에는 토큰·회원 및 세션 식별자·문서 식별자·인증 제공자·주소·응답 본문·자유 입력을 넣지 않는다.
기존 사용자 scope, 릴리즈, 샘플링, Replay 마스킹, 모바일 정제와 `beforeSendMetric` 차단은 유지한다.
