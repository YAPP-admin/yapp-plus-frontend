# `@yapp-plus/api`

어드민과 회원 웹은 같은 백엔드 OpenAPI에서 생성한 API 계약을 사용합니다.
Ky 클라이언트·SDK·타입·Zod·TanStack Query 옵션·MSW 핸들러·Faker factory를 한 번에 생성합니다.
모든 명령은 저장소 루트에서 실행합니다.

## 설치와 재생성

```sh
mise exec -- pnpm install --frozen-lockfile
OPENAPI_INPUT=https://vko4mtd7l4.execute-api.ap-northeast-2.amazonaws.com/v3/api-docs \
  mise exec -- pnpm --filter @yapp-plus/api generate
mise exec -- node --run check
```

`OPENAPI_INPUT`에는 URL 또는 로컬 명세 파일 경로를 지정합니다. 같은 입력으로 재현성을 확인할 때는
명세를 한 번 내려받아 `.context/`에 보관하고 그 파일을 사용합니다. 별도의 수동 OpenAPI를 유지하지 않습니다.
출력은 [src/generated](src/generated)에 저장됩니다. 생성 파일은 직접 수정하지 않고
[생성 설정](openapi-ts.config.ts) 또는 백엔드 명세를 수정한 뒤 재생성합니다.

재생성 후 SDK·타입·스키마 diff와 [공용 핸들러](src/mocks/handlers.ts)의 operation 연결을 확인합니다.
새 operation의 Faker factory가 생겨도 공용 핸들러에 자동 연결되지는 않습니다.
명세의 operationId 변경은 생성 함수명에 영향을 줄 수 있습니다.

생성 SDK는 성공 JSON 응답을 Zod로 검증합니다. 전역 요청 검증과 응답 transformer는 비활성입니다.
Zod resolver는 int64를 안전한 정수 `number`로 검증하고 명세의 범위 제약을 유지합니다. 숫자 문자열과 안전 정수 범위 밖의 값은 허용하지 않습니다. 응답의 추가 필드는 통과하며 validator의 파싱 결과는 SDK가 원본을 대체하지 않습니다. native 인증·기기 등록은 기존 검증을 유지하고 생성 SDK의 신규 자동 검증은 사용하지 않습니다.

화면별 입력·제출 검증은 유지하고 명세의 필수 헤더는 계속 전송합니다. 본문 없는 204, 비JSON 성공 응답과 오류 응답은 성공 JSON 응답 validator의 대상이 아닙니다. 서버 입력 검증·인증·권한 검사는 별도로 필요합니다. 운영 배포 전 서버 계약과 안전 정수 범위를 확인합니다.

## 공개 진입점

| 진입점                           | 용도                                                                            |
| -------------------------------- | ------------------------------------------------------------------------------- |
| `@yapp-plus/api/generated`       | client, SDK, 타입, Zod, Query 옵션                                              |
| `@yapp-plus/api/generated/msw`   | 생성된 `handle*` 함수와 `createMswHandlers`                                     |
| `@yapp-plus/api/generated/faker` | 생성된 `fake*` factory                                                          |
| `@yapp-plus/api/mocks`           | `createApiMockHandlers`, `createApiMockHandlerFactory`, `onUnhandledApiRequest` |

일반 `generated` 진입점에는 Faker·MSW·고정 응답을 export하지 않습니다.
제품 코드는 SDK를 사용하고, 모킹 진입점은 개발 초기화나 테스트에서만 사용합니다.
현재 관리자 기수 목록 조회 함수는 `list9`(`GET /api/admin/generations`)이고, 기수별 세션 목록 조회
함수는 `find2`이다. 회원 팀 사진 조회는 `find1`, 팀원 조회는 `find5`, 이번 주 세션 조회는 `find6`이다.
실제 API 경로는 생성 SDK의 주석에서 확인할 수 있다.

```ts
import { list9Options } from '@yapp-plus/api/generated';

const options = list9Options();
```

## 모의 응답 구성

두 앱은 `createApiMockHandlers(baseUrl)`로 같은 응답을 사용합니다.
base URL은 인증 정보·query·hash가 없는 절대 HTTP(S) URL이어야 합니다.
브라우저는 생성 client 설정의 URL, Vitest는 `https://api.yapp.test`를 사용합니다.

- [fixtures.ts](src/mocks/fixtures.ts): 운영진 로그인·기수 목록·세션 목록·이번 주 세션·공지 수신자와 빈 결과
- [handlers.ts](src/mocks/handlers.ts): Faker 연결, 고정 응답 선택, 204, Zod 검증과 요청 차단
- `createApiMockHandlers(baseUrl, { scenario: 'empty' })`: 대표 목록을 비우고 이번 주 session을 null로 반환

Faker는 요청마다 seed 107과 기준 날짜 `2026-10-26T00:00:00Z`의 독립 인스턴스를 사용합니다.
대표 응답 외 데이터의 도메인 관계, CRUD 저장 상태, 실제 인증·권한·필터·페이지네이션은 재현하지 않습니다.
날짜는 오늘을 따라 바뀌지 않습니다. 시간에 민감한 화면은 필요한 응답으로 덮어씁니다.

공용 핸들러에 연결한 Faker·고정 응답이 우선하며, 연결하지 않은 API는 명세의 전체 응답 예제 또는
501을 반환합니다. Hey API 0.99.0의 MSW 플러그인은 Faker factory를 자동 호출하지 않습니다.
필드 단위 example만으로는 전체 응답이 만들어지지 않으며, 생성 핸들러만 직접 쓰면 공용 응답이 연결되지 않습니다.

2026-10-29 입력 기준 59개 operation 중 기존 38개에 성공 응답이 연결되어 있습니다.
신규 11개 operation은 생성 SDK에 포함되며 성공 mock을 별도로 연결하지 않았습니다. OAuth redirect 6개와
성공 응답 스키마가 비어 있는 출석 close·cancel·override·badge 4개는 501입니다.
이는 백엔드 미구현 여부가 아니라 프런트엔드의 모의 응답 제공 범위입니다.

## 응답 추가와 변경

1. 생성 타입·Faker factory·Zod 스키마·MSW operation 이름을 확인합니다.
2. 일반 응답은 `handlers.ts`의 `factory.all({ pick: ... })`에 `fakerResponse(factory, schema, status)`로 연결합니다.
   기본 상태는 200이므로 생성 API처럼 201인 경우 명시합니다.
3. 의미 관계가 필요한 데이터는 `fixtures.ts`에서 생성 타입의 `satisfies`로 확인하고,
   `fixedResponse`와 해당 Zod 스키마로 연결합니다. 본문 없는 204는 `new HttpResponse(null, { status: 204 })`를 사용합니다.
4. 타입 검사와 개발 브라우저에서 응답을 확인합니다. 생성 코드는 수정하지 않습니다.

공용 JSON 응답은 Zod 검증 실패 시 501로 처리하고 검증에 성공한 원래 데이터를 반환합니다. 스키마 자체가 잘못됐다면 fixture로 숨기지 말고 명세를 수정합니다.

## 기능 테스트에서 응답 변경

독립 서버에는 `createApiMockHandlers(baseUrl, options)`를 사용합니다.
같은 서버에서 테스트마다 내역을 비울 때는 파일당 한 번 `createApiMockHandlerFactory(baseUrl, options)`를
호출하고 반환된 함수를 매 테스트에서 실행합니다. 직접 작성한 응답이 생성 응답보다 우선하며
생성 응답만 재사용합니다. 생성 응답에는 테스트 사이에 유지할 변경 가능한 상태를 두지 않습니다.

두 앱의 Vitest setup이 서버 시작·테스트별 핸들러 초기화·종료를 관리합니다.
테스트마다 생성 client의 base URL을 `https://api.yapp.test`로 설정합니다.
테스트 파일에서는 해당 앱의 `src/mocks/server.ts`에서 `server`와 `apiBaseUrl`을 상대경로로 import합니다.
별도 서버를 시작하거나 브라우저 모킹 플래그를 켜지 않습니다.

아래는 import한 server를 사용해 기존 기능 테스트 안에서 이번 주 세션을 비우는 예시입니다.
공용 타입과 생성 핸들러를 쓰므로 API 경로를 다시 작성할 필요가 없습니다.

```ts
import type { CurrentWeekSessionResponse } from '@yapp-plus/api/generated';
import { handleFind6 } from '@yapp-plus/api/generated/msw';

const emptyWeek = {
  weekStartDate: '2026-10-25',
  weekEndDate: '2026-10-31',
  session: null,
} satisfies CurrentWeekSessionResponse;

server.use(handleFind6({ body: emptyWeek }, { baseUrl: apiBaseUrl }));
```

생성 핸들러에는 테스트용 `baseUrl`을 명시해야 합니다. 생략하면 명세의 서버 주소를 사용합니다.
`server.use` 변경은 테스트 종료 후 `resetHandlers`로 제거됩니다. 직접 만든 override는 공용 핸들러의
Zod 검증을 거치지 않으므로 생성 타입을 사용하고, 필요할 때 해당 스키마로 검증합니다.
제품의 성공·오류 동작은 기능 테스트에서 확인하며 모킹 자체의 전용 테스트는 두지 않습니다.

## 실패 처리와 사용 범위

- 미구현 응답·잘못된 모의 데이터: 501. handler 연결, 데이터와 생성 스키마를 확인합니다.
- 대상 origin·base 경로의 미등록 `/api/` 요청: 실서버로 보내지 않습니다. 브라우저는 MSW 오류 500,
  Node에서는 `Cannot bypass` 오류로 나타납니다. 외부 서비스·정적 자원은 차단 대상이 아닙니다.
- 브라우저 초기화 실패: 화면을 열지 않습니다. worker 파일과 개발 서버를 확인한 뒤 새로고침합니다.
- 범위: 개발 브라우저·Vitest. SSR 요청·route loader·네이티브·WebView 실기기·Storybook은 포함하지 않습니다.
  기존 화면의 직접 mock 서비스를 생성 SDK로 전환하는 작업도 별도입니다.

앱별 실행과 worker 갱신은 [어드민](../../apps/admin/README.md), [회원 웹](../../apps/web/README.md)을 참고합니다.

## HTTP 오류 계약

각 앱 진입점은 `import '@yapp-plus/api/setup';`으로 기본 생성 client의 interceptor를 등록한다.
생성 Query/Mutation과 직접 SDK 호출에 동일하게 적용된다. HTTP 오류는 `ApiError.status`와
`ApiError.body`로 확인하고 body는 생성 Zod 스키마로 검증한다. 생성된 오류 타입은 여전히
서버 본문 타입이므로 catch·mutation.error에서는 `instanceof ApiError`로 먼저 좁힌다.
네트워크·취소·성공 응답 검증 오류는 원래 예외를 유지한다. 오류 message에는 HTTP 상태만 넣으며
요청·헤더·URL을 보관하지 않는다. 응답 body 자체는 기존과 같이 포함되므로 통째로 로그하지 않는다.

`runtimeConfigPath`는 Ky의 `throwHttpErrors: false`를 기본값으로 지정한다. Ky 2의 오류 본문
선소비를 막고 생성 SDK가 오류 본문 파싱과 `throwOnError`를 처리하게 한다.
`throwOnError: false`에서는 `result.error`가 ApiError이고 `result.response.status`도 유지된다.
요청에서 kyOptions를 직접 덮어쓸 때는 기본 옵션을 보존하거나 `throwHttpErrors: false`를 포함한다.
별도 createClient 인스턴스에는 기본 client의 interceptor가 자동 전파되지 않는다.

2026-11-19 공개 명세로 재생성했다. 관리자 기수 목록 조회와 해당 타입·Zod 스키마·TanStack Query
옵션이 추가됐고, 기존 목록 operation 이름이 변경됐다. 세션 생성·조회에는
roadAddress·latitude·longitude·detailAddress가 추가되며 모의 legacy 세션은 새 nullable 필드를 null로 제공한다.

setup은 생성 client와 ApiError 정의만 직접 참조하며 SDK barrel을 경유하지 않는다.
ApiError만 import하면 등록 부수 효과가 없다. 현재 패키지는 sideEffects를 제한하지 않으므로
setup이 제거되지 않는다. 추후 sideEffects를 제한하면 ./src/setup.ts를 반드시 보존 대상으로 지정한다.

2026-12-08 개발 서버 명세 스냅샷(SHA-256 `0e3f9e39c2779f297a6fdf03fc9557f5e80d87f1d8ab73ce4f372a7ad6d94374`)으로 재생성했다. 개발 명세의 기본 서버 URL은 개발 서버이며 앱은 환경별 API 주소를 별도로 설정한다. 운영 배포 전 서버 계약 호환성을 확인한다.

2026-12-21 개발 서버 명세 스냅샷(SHA-256 `0aaa17985ded367dd7b8e368046b4d14cfd15695b49c102556370b866d748cae`)으로 재생성했다. 소모임 회원 API 13개와 어드민 API 2개가 추가되어 기존 일부 생성 함수 이름이 바뀌었다. 신규 소모임 성공 mock은 각 연동 작업에서 추가한다.

2026-12-22 개발 명세 스냅샷(SHA-256 `0b5ea282e50c810a09e17e82125d273d9671ae53bcc39a3620b6a55d2536b6c8`)으로 재생성했다. 팀 세션 사진 조회 3개와 어드민 소모임 3개 계약을 포함하며, 기존 생성 함수 15개의 호출부를 경로 기준으로 맞췄다. [YAP-235](https://linear.app/yappplus/issue/YAP-235)

2027-01-01 개발 명세 스냅샷(SHA-256 `d50cb6f10c830a40f4b2fb295860330298c6a9d2541c420a8644da6650d9fd83`)으로 재생성했다. 번개 회원 API 14개와 어드민 API 4개가 추가됐고 기존 138개 경로·메서드 중 37개의 생성 함수명이 바뀌었다. 모임 목록은 `AppGatheringCard`의 `type`으로 두 카드 유형을 구분한다. 알림의 `impromptuId`는 번개 일정과 무관한 경우에도 null로 제공해야 하므로 운영 배포 전 서버 호환성을 확인한다.
