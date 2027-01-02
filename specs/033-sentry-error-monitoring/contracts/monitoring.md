# 오류 수집·환경·배포 계약

## 환경과 설정

조직은 `yapp-0k`, 프로젝트는 `yapp-plus-admin`·`yapp-plus-web`·`yapp-plus-mobile`이다.
DSN·토큰 실제 값은 문서에 기록하지 않는다. SDK 인증과 CI 업로드 토큰은 별도다.

| 대상                        | 활성화와 환경              | 공개 설정                           |
| --------------------------- | -------------------------- | ----------------------------------- |
| Cloudflare 개발 웹·관리자   | enabled / development      | 앱별 DSN·release                    |
| Vercel 운영 웹·관리자       | enabled / production       | 앱별 DSN·release                    |
| YAPP+ Dev / testflight-dev  | release 실행 / development | 모바일 DSN·dev variant              |
| 운영 iOS / testflight       | release 실행 / production  | 모바일 DSN·production variant       |
| PR Preview·로컬·자동 테스트 | disabled                   | 설정 불필요·필수 검사와 업로드 생략 |

웹·관리자 빌드는 VITE_SENTRY_ENABLED, VITE_SENTRY_ENVIRONMENT, VITE_SENTRY_RELEASE와
앱별 VITE_SENTRY_WEB_DSN·VITE_SENTRY_ADMIN_DSN을 사용한다. enabled는 기본 false이며
활성화 시 true 값과 정확한 두 환경 값·비어 있지 않은 DSN·release를 확인한다.
DSN 해석은 SDK에 맡기며 불완전한 runtime 설정은 예외를 던지지 않고 수집을 비활성화한다.
서버는 SENTRY_ENABLED·SENTRY_ENVIRONMENT·SENTRY_RELEASE·SENTRY_ADMIN_DSN을 사용한다.
Cloudflare는 runtime binding에서 읽고 Vercel은 서버 런타임 환경에서 읽는다.
두 서버에 DSN·환경·릴리스를 실제로 제공하고 빌드 변수만 주입한 것으로 완료 처리하지 않는다.

모바일 DSN은 EXPO_PUBLIC_SENTRY_DSN으로 전달하고 환경은 공개 APP_VARIANT 계약에서 결정한다.
SHA는 EXPO_PUBLIC_SENTRY_GIT_SHA로 JS에 주입하며 app.config.extra·네이티브 plugin 설정에 넣지 않는다.
기본 `__DEV__` 실행은 비활성화하고 실제 앱 검증 시에만 명시적 임시 설정을 사용한다.
모바일 DSN·variant는 IPA·OTA에 동일하게 공급한다. EAS preview는 PR Preview와 무관하다.

Doppler dev/prd의 앱별 DSN을 배포별로 선택한다. 업로드에는 SENTRY_ORG·SENTRY_PROJECT·
SENTRY_AUTH_TOKEN만 필요한 단계에 전달한다. 모바일 공개 env template의 허용 목록에 토큰은 넣지 않는다.
SENTRY_AUTH_TOKEN은 client prefix·Expo extra·캐시 키·배포 runtime binding에 넣지 않는다.
Turbo에는 활성화 여부·공개 DSN·환경·release·preset을 입력으로 선언한다. 회원 웹 업로드는 캐시와 분리하고, 관리자는 공식 플러그인 업로드를 포함한 build의 캐시를 끈다. 관리자 빌드 플러그인만 passThroughEnv로 토큰을 받는다.
Vercel 관리자 고정 runtime 설정은 Doppler yapp-plus-admin/prd의 Production sync에서 제공하며, 이 config에는 업로드 토큰을 두지 않는다. SHA별 release만 배포 명령에 전달한다.

## 관측 기능과 보고 데이터

개발·운영은 오류·trace·Replay 세션/오류·지원되는 profile의 샘플링을 1.0으로 설정한다. 명시적 진단 로그도 전송하며 로컬·테스트·PR Preview는 모두 비활성화한다.
허용: 예외 유형·민감값만 정제한 원문 메시지·호출 스택·cause, 앱·환경·release·실행 영역, 오류 코드·HTTP 상태·실행 시간·마스킹된 Replay·진단 로그,
웹·모바일의 내부 회원 ID, 정규화 경로, iOS 버전·빌드·variant·runtime·update ID, SDK 기본 비식별 기기·OS 정보.

제외: 웹·모바일의 user.id를 제외한 user 정보·IP 추론, 쿠키·헤더·본문, Query/Mutation key·variables·응답 객체, 원본 브리지 메시지,
console/DOM text breadcrumb, 사진·위치·푸시/설치 토큰·이름·이메일·계좌·로그인 자격.
화면·네트워크·탐색 URL은 정규화하고 API는 /api/:path로 통일해 query/hash·동적 ID를 제거한다. Replay 녹화 내부 URL·일부 DOM 속성은 기본 SDK 마스킹으로 제거되지 않으므로 실제 녹화를 점검하고 민감 영역은 data-sentry-block으로 차단한다. 코드 스택 URL은 query/hash·민감값만 정제하며 외부 origin 프레임·함수명·줄·열·debug ID를 보존한다.
기본 integration을 복원하고 dataCollection과 각 전송 경로의 정제를 적용한다. Replay는 텍스트·입력 마스킹·미디어 차단을 유지하고 콘솔 원문·네트워크 본문은 기록하지 않는다. 오류 beforeSend만으로 trace·Replay·로그·profile까지 정제됐다고 간주하지 않는다.
네이티브 자동 크래시·스코프·breadcrumb도 JS 필터만으로 보호된 것으로 간주하지 않는다.
메시지를 일괄 정적 문구로 교체하지 않는다. 토큰·이메일·계좌 등 민감값은 치환하며 원본 body·사용자 입력을 오류나 로그 문자열에 삽입하지 않는다.
웹 profiling은 Chromium에서만 활성화하고 서버·네이티브는 SDK/런타임별 지원을 확인한다. 지원하지 않는 기능의 미수신을 100% 수집 실패나 검증 성공으로 기록하지 않는다.

### 회원 웹 진단 계약 (2026-12-21)

회원 웹에는 위 공통 정제 방식보다 이 계약을 우선 적용한다. 앱은 전송 직전에 필드를 삭제하거나
URL과 메시지를 다시 쓰지 않는다. SDK의 dataCollection, 기본 통합과 Replay 마스킹을 사용한다.
Console 인자와 URL의 동적 ID가 남을 수 있으므로 기록할 데이터는 발생 지점에서 검토한다.
선택지 문구에도 별도 마스킹 예외를 두지 않는다. 오류 태그와 span·로그·metric 속성에
`client_type`을 설정한다. 사용자 scope에는 내부 ID만 연결하며 계정 변경 시 SDK 세션을 분리한다.

- 회원 웹 초기화에서 생성 SDK 오류 인터셉터를 등록하고 원본 오류 객체에 대응하는 진단만 보관한다.
  HTTP 오류·응답 검증 오류·기타 요청 오류를 구분하며 API 경로 템플릿, method, 실제 응답 status를 남긴다.
- 검증 오류의 추가 진단에는 실패 개수와 최대 10개의 `code: path`를 기록한다. 오류 원문은 SDK에 맡긴다.
- 오류 이벤트의 `api` context와 `error_kind`, `api_method`, `api_endpoint`, `http_status` tag에 반영한다.
  HTTP·검증 오류는 종류·method·경로 템플릿·status로 묶어 배열 위치나 path ID가 그룹을 나누지 않는다.
  기타 요청 오류에는 SDK 기본 fingerprint도 유지한다. 경로 템플릿은 API 오류의 추가 진단에만 적용한다.
- 인터셉터는 직접 보고하거나 오류를 교체하지 않는다. 기존 Query/Mutation·경계 보고를 유지하며 앱에서 오류를 제외하지 않는다.
  정적 콘텐츠 오류에는 실제 API 요청이 없으므로 API 진단을 만들지 않는다.
- 롤백은 회원 웹의 수집 설정을 이전 버전으로 복원한다.

## 실패와 게시 순서

- 설정 오류·업로드 실패: 수집 대상 배포를 실패시키고 새 버전 게시를 실행하지 않는다.
- PR Preview 배포 workflow는 제거한다. PR CI·수동 Preview 빌드는 Sentry 설정 없이 실행하며 수집·업로드를 비활성화한다.
- 런타임 설정 누락·잘못된 환경·SDK 초기화 및 전송 오류: 수집만 중단하고 기존 화면·인증·HTTP 응답을 변경하지 않는다.
- 웹 런타임은 활성화·필수 문자열·development/production만 확인한다. DSN 해석은 SDK에 맡기고 release SHA 형식·대상 프로젝트·배포 환경 일치는 후속 빌드/배포 단계에서 검증한다.
- OTA: export → 대응 bundle/map 업로드 → 동일 dist를 skip-bundler로 게시한다.
- Native: 공동 출시 계약의 1.0.12를 유지하고 SDK 추가에 따라 바뀐 fingerprint의 새 바이너리를 만든다. 기능별 버전 증가는 강제하지 않는다.
- 일회성 SHA·CI ID·토큰 변경으로 native fingerprint가 바뀌면 게시 전에 원인을 해결한다.
- API·브리지 공개 계약과 개발·운영 배포 trigger·채널·식별자는 변경하지 않는다.

웹은 확정한 인증 cache에서 내부 회원 ID만 setUser에 연결하고 로그아웃·탈퇴·재인증 필요·cache 제거 시 해제한다. 이름·이메일·전화번호·토큰·native 세션 ID를 첨부하지 않는다. span·로그의 SDK 진단 속성·성능 측정값·연결 정보는 보존한다. Replay는 SDK 기본 transport·압축을 사용하고 녹화 JSON을 재작성하지 않는다.

SDK 정제와 별도로 프로젝트의 scrubIPAddresses=true와 Advanced Data Scrubbing의 [Remove] [Anything] from [$user.geo.**]를 적용한다. IP를 저장하지 않아도 서버가 지역 정보를 추정할 수 있기 때문이다. 현재 웹 프로젝트에 적용했으며 관리자·모바일은 각 단계에서 확인한다. 기존 저장 자료에 소급 적용되지 않으며 user.id는 제거하지 않는다.

모바일은 nativeSession.snapshot의 확정한 userId만 동기화하며 세션 변경·로그아웃·구독 해제에 갱신한다. 토큰·이름·세션 ID는 읽거나 전달하지 않는다. JS beforeSend/transaction/span/log와 beforeBreadcrumb에서 정제하고 native 자체 HTTP breadcrumb·자동 콘솔 로그는 제외한다. native 오류·Replay는 JS beforeSend를 거친다고 가정하지 않으며 SDK의 sendDefaultPii=false·본문 미수집·WebView Mask와 프로젝트 IP/geo 제거를 함께 사용한다. 실제 native payload 검증은 새 바이너리의 T031/T039에서 수행한다.
