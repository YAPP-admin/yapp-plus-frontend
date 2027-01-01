# YAPP+ 회원 웹

모든 명령은 저장소 루트에서 실행합니다. Node·pnpm은 mise에 고정된 버전을 사용합니다.

## 개발 서버

```sh
mise exec -- pnpm install --frozen-lockfile
mise exec -- node --run dev:web
```

기본 주소는 `http://localhost:3000`입니다. 회원 기능 화면은 현재 준비 중 안내를 표시하며,
직접 mock 서비스로 회원 기능을 제공하지 않습니다. 생성 API를 사용하는 브라우저 요청에는
아래 설정으로 MSW를 적용할 수 있습니다. 모킹 활성화가 미구현 화면을 구현하지는 않습니다.

## 배포 API 연결

배포 빌드는 `VITE_STATIC_CONTENT=false`로 일정·공지·이번 주 세션·공지 읽음을 실제 API에서
조회하고 저장합니다. 로그인한 앱 WebView는 네이티브 세션의 토큰을 기존 SDK 요청에 전달합니다.
일반 브라우저에서 로그인하지 않은 사용자는 회원 API를 조회하지 않고 기존 로그인 안내를 봅니다.

이 값은 빌드 시 결정되므로 변경 후에는 새 빌드와 배포가 필요합니다. 정적 콘텐츠로 임시 복구해야
하면 `VITE_STATIC_CONTENT=true`로 바꾼 뒤 다시 빌드·배포합니다. 개발·테스트의 MSW 사용 여부는
이 설정과 별개이며 아래 `VITE_API_MOCKING` 설정을 따릅니다.

## API 모킹 켜기와 끄기

```sh
VITE_API_MOCKING=true mise exec -- node --run dev:web
```

반복해서 사용할 때는 앱 디렉터리에 `.env.local`을 만들고
[.env.example](.env.example)을 참고해 `VITE_API_MOCKING=true`를 설정합니다.
설정 변경 후 개발 서버를 재시작하고 페이지를 새로고침합니다.

- 미지정·`false`: 모킹 비활성. 기존 화면을 바로 표시합니다.
- `true`: development에서 worker 준비 후 화면을 표시합니다.
- 그 밖의 값: 개발 환경에서 오류 안내를 표시합니다.
- production·test: 이 플래그로 브라우저 worker를 시작하지 않습니다.

끄려면 `VITE_API_MOCKING=false`로 설정한 뒤 개발 서버와 페이지를 다시 시작합니다.
모킹은 생성 client의 base URL을 기준으로 구성합니다. 주소를 바꿀 때는 worker 초기화 전에
client 설정을 적용하고 페이지를 새로고침합니다.

## 팀 세션 인증 모아보기 검수

다음 명령으로 홈 배너, 인증 목록과 상세 피드를 합성 데이터로 확인합니다.

```sh
VITE_API_MOCKING=true mise exec -- node --run dev:web
```

홈 배너 시연은 `http://localhost:3000/?teamGalleryPreview=1`에서 이번 주 팀 세션을
합성합니다. 해당 모킹은 서버 API를 변경하지 않습니다. 모아보기 접근 권한과 사진 공개는
서버가 검증합니다.

## 초기화 실패와 worker 갱신

준비 안내가 오류 안내로 바뀌면 개발자 도구의 오류와 `/mockServiceWorker.js` 응답을 확인합니다.
Service Worker를 지원하는 localhost 또는 HTTPS 환경에서 사용합니다.
worker가 없거나 MSW 버전을 변경했다면 다음 명령으로 다시 생성합니다.

```sh
mise exec -- pnpm --filter @yapp-plus/web exec msw init public --save
```

[public/mockServiceWorker.js](public/mockServiceWorker.js)는 생성 파일이므로 직접 수정하지 않습니다.
저장소는 고정 MSW 버전의 postinstall 복사를 비활성화하고 CLI로 명시적으로 갱신합니다.
생성 후 개발 서버를 재시작하고 새로고침합니다. 초기화 실패 중에는 자식 화면을 열지 않습니다.

## 기능 테스트

```sh
mise exec -- pnpm --filter @yapp-plus/web test
```

기본 명령은 두 Vitest 프로젝트를 함께 실행합니다.

- `unit`은 DOM, API 클라이언트 설정, MSW가 필요 없는 순수 함수와 스키마 테스트를
  `.unit.test.ts`로 작성할 때 사용합니다. Node.js에서 공통 초기화 없이 실행합니다.
- `integration`은 나머지 테스트를 happy-dom에서 실행합니다. 화면을 렌더링하지 않아도
  MSW나 브라우저 API를 쓰면 기존 `.test.ts` 또는 `.test.tsx` 이름을 유지합니다.

`integration`에서는 [vitest.setup.ts](vitest.setup.ts)가 [테스트 서버](src/mocks/server.ts)를 시작하고,
각 테스트 전에 상태가 있는 핸들러를 새로 만들고 생성 기본 응답만 재사용합니다. 생성 client를 `https://api.yapp.test`로 설정합니다.
테스트 종료 후 기존 렌더 cleanup과 `resetHandlers`를 실행하고 파일 종료 시 서버를 닫습니다.
브라우저 플래그나 별도의 `listen` 호출은 필요하지 않습니다.

실제 기능 테스트에서 앱의 `server`와 `apiBaseUrl`을 import하고 `server.use`로 응답을 바꿉니다.
응답 타입·생성 handler 사용 예시는 [API 패키지 README](../../packages/api/README.md)를 참고합니다.
모킹 자체를 위한 별도 테스트는 추가하지 않습니다.

응답 순서나 로딩 상태를 검증할 때는 [holdResponse](src/shared/testing/hold-response.ts)의
`ready`를 핸들러에서 기다리고, 필요한 상태를 확인한 후 `release()`로 응답을 보냅니다.
디바운스·타임아웃은 `vi.useFakeTimers()`로 제어하고 React에서는
`await act(() => vi.advanceTimersByTimeAsync(ms))`로 진행합니다.
이때 사용자 입력에는 `userEvent.setup({ advanceTimers: vi.advanceTimersByTimeAsync })`를 쓰고
종료 시 `vi.useRealTimers()`로 복구합니다. 날짜만 고정할 때는 `Date`만 모킹합니다.

## 번들 크기 측정

CI Verify 빌드의 manifest로 정적 진입 JS와 전체 JS의 개별 gzip 크기 합계와 파일 수를
Actions Summary에 기록합니다. 동적 진입점은 정적 진입 파일을 이미 받은 상태에서 필요한 JS를
각각 표시합니다. 서로 다른 진입점이 공유 파일을 포함하므로 행을 합산하지 않습니다.
Entry와 기존 공통 Activities 단일 파일 크기도 별도로 표시합니다.

main의 정상 측정값을 Actions 캐시에 저장합니다. PR은 base commit, main push는 이전 commit을
우선 비교하고 기록이 없으면 최근 main 기록을 사용합니다. 캐시가 없으면 현재 값만 표시합니다.
내부 빌드는 Doppler 개발 설정에서 모임 미리보기와 Sentry를 끄고, 외부 fork는 공개 API 설정을
사용합니다. 두 빌드의 기준은 구분하며 외부 fork에는 별도 기준이 없으면 현재 값만 표시합니다.
환경 변수의 변경 여부를 자동으로 확인하지 않으므로 설정이 바뀐 경우 비교 결과를 해석할 때
고려합니다. Node·Vite 버전은 측정 결과에 표시합니다.
같은 저장소의 PR에는 정적 진입과 전체 JS의 gzip 크기·파일 수, 비교 기준과 상세 보고서 링크를
자동 댓글 한 개로 갱신합니다. 외부 fork와 main 푸시에는 Actions Summary만 남깁니다.
캐시 만료, 측정·댓글 오류와 크기 증가는 CI를 차단하지 않습니다.

로컬에서는 회원 웹을 측정 플래그로 빌드하고 스크립트를 실행합니다.

```sh
WEB_BUNDLE_REPORT=true VITE_ENABLE_MOIM_PREVIEW=false VITE_SENTRY_ENABLED=false \
  mise exec -- pnpm --filter @yapp-plus/web build
mise exec -- node apps/web/scripts/report-bundle-size.ts --output /tmp/web-bundle.json
mise exec -- node apps/web/scripts/report-bundle-size.ts --baseline /tmp/web-bundle.json
```

같은 설정의 빌드만 비교합니다. 정적 진입 파일과 동적 청크의 의존성은 빌드 결과에서 계산한
값이며, 실제 화면별 요청과 전송량은 인증 상태·탐색 경로·브라우저 캐시에 따라 달라집니다.

## Sentry 실행 환경 구분

회원 웹의 오류 이벤트 태그와 성능 span 속성 `client_type`은 앱 WebView에서 `webview`,
일반 브라우저에서 `browser`입니다. 원본 User-Agent는 이 구분을 위해 전송하지 않습니다.
Sentry Explore에서 `environment:production client_type:webview`로 앱 성능을 조회하고,
일반 브라우저는 `client_type:browser`로 조회합니다. LCP는 여기에
`span.op:ui.webvital.lcp`를 추가합니다. 실제 검색 가능 여부와 최초 적용 릴리즈는 배포 후
확인하며, 속성이 없는 이전 데이터는 구분되지 않습니다.

수집 제어에는 Sentry의 `dataCollection`과 Replay 설정을 사용합니다. 앱에서 오류·로그·URL을
다시 정제하지 않습니다. Console 인자, 오류 문구, scope와 URL에 개인정보나 인증값을 넣지 않습니다.
생성 API 오류는 `api_endpoint` 템플릿으로 비교합니다. HTTP span의 `url.path`에는 실제 ID가 남을 수 있습니다.

Replay는 SDK 기본값으로 선택지 문구와 입력값을 마스킹하고 미디어를 차단합니다.
Replay의 `networkDetailAllowUrls` 기본값은 빈 배열이므로 요청·응답 본문은 수집하지 않습니다.
URL을 추가하면 기본적으로 본문도 기록되며 `dataCollection.httpBodies`로 차단되지 않습니다.

## 검증과 제한

팀 사진 presign·접수도 실서버로 우회하지 않고 기존 생성 MSW 정책을 따릅니다.
별도 모의 업로드 흐름은 제공하지 않으며, 실제 제출 검증은 모킹을 끈 iPhone에서 진행합니다.

```sh
mise exec -- node --run check
mise exec -- node --run build
```

미구현 응답은 501, 미등록 대상 API는 오류로 차단되며 실서버로 우회하지 않습니다.
정적 자원과 외부 서비스는 모킹 대상이 아닙니다. 프로덕션은 플래그와 관계없이 모킹을 시작하지 않으며,
정적 worker 파일이 배포 폴더에 존재하는 것만으로 worker가 등록되지는 않습니다.

브라우저 모킹은 클라이언트 요청에만 적용됩니다. SSR·route loader·네이티브·실기기 WebView 요청은
포함하지 않습니다. 전체 CRUD 상태나 실제 인증을 재현하지 않습니다.
API 재생성·응답 추가·현재 지원 범위는 [API 패키지 README](../../packages/api/README.md)에 있습니다.
