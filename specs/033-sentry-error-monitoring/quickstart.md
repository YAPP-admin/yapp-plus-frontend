# 실행과 검증 안내

## 준비

1. 최신 main 동기화와 문서 리뷰를 마친 뒤 해당 앱 단계만 구현한다.
2. contracts/monitoring.md의 공개 설정·업로드 전용 설정을 Doppler dev/prd와 실제 서버 runtime에 연결한다.
3. DSN·토큰을 출력하지 않는다. 시험 데이터는 가짜 값만 사용한다.
4. 실기기 빌드·제출·실제 배포는 대상과 승인 범위를 확인하고 실행한다.

## 자동 검사

구현된 앱에 대해 저장소 루트에서 고정 도구체인으로 실행한다. 아직 구현하지 않은 앱의 검증은 해당 단계에서 수행한다.

```sh
mise exec -- pnpm --filter @yapp-plus/web test
mise exec -- pnpm --filter @yapp-plus/admin test
mise exec -- pnpm --filter @yapp-plus/mobile test
mise exec -- node --run typecheck
mise exec -- node --run expo:doctor
```

최종 품질 게이트는 node --run check와 node --run build의 CI 결과를 확인한다.
관련 빌드 설정 변경은 실제 preset의 새 실행으로 검증하며 Turbo 캐시 재사용을 새 실행으로 적지 않는다.

## 앱 수집 확인

- 각 앱의 실제 초기화 경로에서 고유한 임시 시험 예외를 발생시킨다. 별도 capture 스크립트로 대체하지 않는다.
- 개발 웹·관리자, 운영 웹·관리자, 개발·운영 iOS 각각 환경·release·소스 위치를 확인한다.
- iOS는 JS·네이티브 크래시·WebView 프로세스 종료와 embedded/OTA 실행을 구분한다.
- sentry issue list yapp-0k/프로젝트 --query 'Sentry test error' --period 1h로 조회하고,
  issue view에서 title·permalink·정제된 스택 필드만 선택해 확인한다. 전체 request payload는 출력하지 않는다.
- 수신은 수초 간격으로 제한 재조회한다. 미수신은 초기화·환경·DSN·transport를 진단하고 미검증으로 남긴다.
- 실제 minified 번들에서 원본 파일·줄·코드가 복원되는지 확인한 후 임시 trigger를 제거한다.

## 정책 확인

- 401·403·일반 4xx·취소·오프라인은 0건, 5xx·예상 밖 예외는 1건인지 확인한다.
- Query에서 오류 경계로 같은 Error가 넘어가도 1건, 새 요청의 새 Error는 별도 보고되는지 확인한다.
- 이메일·토큰·계좌·위치·사진·중첩 body·URL query/hash의 가짜 값을 주입하고 event·breadcrumb에 없음을 확인한다.
- PR Preview·로컬·테스트에 DSN·토큰 없이 빌드하고 외부 전송·업로드가 실행되지 않음을 확인한다.
- 수집 통신 차단 상태에서 로그인·인증 복원·오류 fallback·출석/정산 입력 보존을 확인한다.

## 관리자 서버와 배포 확인

- NITRO_PRESET=vercel과 cloudflare_module을 각각 새 빌드한다.
- Cloudflare는 wrangler dry-run 이후 local workerd에서 SSR·server function 오류를 실행한다.
- Worker request의 env/context·waitUntil 보존, 두 병렬 요청의 scope 격리, Node import 누출 없음,
  CSRF 차단·정상 요청 허용을 확인한다. dry-run 성공만으로 수집 성공으로 기록하지 않는다.
- 최종 클라이언트·서버 bundle의 debug ID와 업로드 자료가 일치하며 공개 map 접근이 불가능한지 확인한다.

## 모바일·업로드 실패 확인

- 두 프로필에 대해 SDK 전후 fingerprint와 앱 버전을 비교하고 새 바이너리를 설치한다.
- 같은 네이티브 설정에서 두 SHA·비밀 교체·JS 변경이 runtime을 바꾸지 않는지 확인한다.
- dev·testflight 채널에 대응하는 variant/runtime만 업데이트를 받는지 실기기로 확인한다.
- 업로드 명령을 실패시키는 격리된 시험에서 게시 명령이 실행되지 않는지 검증한다.
- 정상 재시도에서는 동일 dist를 게시하고 소스맵과 실제 오류가 일치하는지 확인한다.

## 복구

수집 설정 문제는 해당 환경을 비활성화하고 웹·서버를 이전 정상 배포로 복구한다.
OTA는 동일 variant·fingerprint의 정상 update 또는 embedded bundle로 복구하며 새 네이티브
SDK 결함은 수정 바이너리를 배포한다. 운영 롤백 시험은 대상·테스터 영향을 정해 별도 승인 후 실행한다.

## 확대 기능 검증

- T035/T036 후 개발·운영의 오류·Tracing·Replay 세션/오류·지원 profile 샘플링 1.0과 진단 로그 수신을 확인한다. PR Preview·로컬·테스트 제외를 모든 전송 경로에 확인한다.
- 일반 TypeError 메시지·외부 코드 프레임·함수명·cause 보존과 이벤트·span·로그·Replay의 민감값 제거를 각각 확인한다. Replay는 가짜 개인정보 화면으로 마스킹·미디어 차단·WebView 차단을 검증한다.
- Chromium의 Document-Policy 응답과 실제 profile을 확인한다. Safari/WKWebView는 웹 profiling 미지원, 서버·네이티브는 단계별 SDK 지원과 실제 수신을 구분해 기록한다.

## 웹 배포 설정·재시도

- Doppler dev/prd에 VITE_SENTRY_WEB_DSN과 업로드 권한의 SENTRY_AUTH_TOKEN을 준비한다. 값은 출력하지 않는다. 저장소 구현만으로 외부 설정 완료를 의미하지 않는다.
- 개발·운영 활성화·환경·web@<GITHUB_SHA> release는 기존 GitHub Actions의 빌드 명령에 직접 주입한다. 공통 Doppler dev 설정에 VITE_SENTRY_ENABLED=true를 넣어 로컬 개발까지 활성화하지 않는다.
- 빌드 자식 프로세스에서는 SENTRY_AUTH_TOKEN을 제거한다. 업로드 단계만 토큰을 받으며 SENTRY_ORG=yapp-0k·SENTRY_PROJECT=yapp-plus-web을 고정한다. Vercel 공개/런타임 환경에 업로드 토큰을 등록하지 않는다.
- Cloudflare는 apps/web/dist, Vercel은 .vercel/output/static을 고정 CLI @sentry/cli@4.6.0으로 inject→upload --no-rewrite --wait=300→map 삭제 순서로 처리한다. 실패하면 후속 배포를 실행하지 않는다.
- 실패한 업로드는 map을 보존하므로 같은 산출물로 재시도할 수 있다. 이미 map을 삭제한 성공 산출물은 빌드/cache에서 원본을 복구해 업로드 단계를 다시 수행한다. 업로드는 Turbo cache 밖에서 매번 실행한다.
- PR Preview 배포 workflow는 제거하고 PR CI 검증은 유지한다. 검사용 CI 빌드의 Sentry 수집은 비활성화한다. Vercel Preview는 프로젝트에 활성화 값이 남아 있어도 Vite에서 비활성화를 강제한다.
- 업로드 실패·Preview 제외·토큰 격리는 실제 Actions 셸 명령을 가짜 CLI로 치환한 격리 검증으로 확인한다. 별도 배포 스크립트·테스트·타입 설정은 두지 않는다. 실제 지원 브라우저의 Replay·프로파일 수신과 운영 원본 스택은 별도 검증한다.

## 관리자 배포 설정·재시도

- 빌드용 Doppler yapp-plus dev/prd의 VITE_SENTRY_ADMIN_DSN·SENTRY_AUTH_TOKEN을 사용한다. 활성 빌드에는 공개 활성화·환경·admin@<GITHUB_SHA>를 기존 Actions에서 전달한다. 로컬·일반 CI·Preview는 기본 비활성화다.
- 공식 sentryTanstackStart 플러그인이 두 preset의 hidden map 생성·원본 코드 합성·debug ID·업로드·삭제를 처리한다. 별도 관리자 소스맵 CLI 단계는 없다. 토큰 누락은 빌드 설정에서 차단하고 업로드 실패는 공식 errorHandler에서 다시 던져 빌드·배포를 중단한다. 실패 재시도는 같은 SHA를 새로 빌드한다.
- apps/admin/turbo.json은 build 캐시를 끄고 SENTRY_AUTH_TOKEN만 passThroughEnv로 추가한다. 상위 공개 환경·의존성·출력을 상속하고 다른 앱의 캐시 설정은 유지한다. 토큰은 빌드 플러그인에만 사용하며 공개 prefix·runtime·캐시 키에 넣지 않는다.
- Vercel 운영 runtime은 Doppler yapp-plus-admin/prd → yapp-plus-admin Production의 Dynamic sync에서 SENTRY_ADMIN_DSN·SENTRY_ENABLED=true·SENTRY_ENVIRONMENT=production을 자동 제공한다. 기존 VITE 공개 변수는 unmasked로 지정한다. 업로드 토큰은 이 config에 등록하지 않는다. SHA별 SENTRY_RELEASE만 deploy --env로 전달한다.
- 빌드 DSN과 runtime DSN은 같은 관리자 프로젝트를 가리킨다. DSN을 교체하면 yapp-plus의 빌드용 값과 yapp-plus-admin/prd의 runtime 값을 함께 바꾼다. Doppler 연결과 sync는 원격 설정이며 코드만으로 완료 처리하지 않는다.
- Cloudflare 개발 runtime은 기존 wrangler --var로 서버 활성화·환경·release·DSN을 전달한다. 공식 Workers 자동 sync는 없으며 Pages 연동으로 대체하지 않는다.
- Preview는 Node에서도 VERCEL_ENV=preview이면 수집하지 않는다. 수집 문제는 설정 비활성화와 이전 정상 플랫폼 배포로 복구한다. 실제 배포·롤백은 별도 승인 범위다.

## 회원 웹의 SDK 기본 수집 검증 (YAP-244)

회원 웹은 앞의 공통 절차에서 앱 자체 정제·4xx 제외 기대를 적용하지 않는다.
`pnpm --filter @yapp-plus/web exec vitest run src/app/monitoring`으로 scope와 API 진단을 확인한다.
일반 브라우저와 앱에서 릴리즈별로 `client_type`을 확인하고, Replay에서 고정 선택지 문구와
자유 입력이 모두 마스킹되는지 확인한다. Console 인자와 동적 경로는 SDK 전송 데이터에 남을 수 있으므로 가상 값만 사용한다.
