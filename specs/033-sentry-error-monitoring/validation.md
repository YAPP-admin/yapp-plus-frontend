# 검증 기록

## 문서 단계 — 2026-12-03

- 기준 원격: origin/main 51201f3d. 작업 브랜치는 69커밋 뒤이며 동기화하지 않았다.
- 이슈 #720과 사용자 지시를 기준으로 development·production, PR Preview 제외를 대조했다.
- 조직·CLI·프로젝트 3개 준비는 이전 단계에서 완료되었으며 앱 수집은 미구현이다.
- Spec Kit spec/plan/tasks 템플릿과 setup-plan.sh·setup-tasks.sh를 사용했다.
- .specify/extensions.yml이 없어 전후 hook은 해당 없음이다. 브랜치 생성·전환·이름 변경은 하지 않았다.
- setup-plan.sh 출력의 BRANCH는 기능 식별값이며 실제 Git 브랜치는 DongjaJ/sentry다.
- 문서 링크·placeholder 검사 통과. T001~T034의 연속성·중복 없음 확인 통과.
- oxfmt --check: 새 실행 통과. git diff --check: 추적 파일 통과. 신규 파일은 별도 공백 검사한다.
- origin/main에 같은 기능 디렉터리가 없음을 확인했다. 당시 신규 문서는 추가 542줄·삭제 0줄이었다. 이후 변경량은 아래 최신 기록을 따른다.

## 문서 단계 당시 미실행과 남은 위험

- 앱 테스트·typecheck·check/build·Expo Doctor: 문서만 변경했으므로 이번 단계에서 실행하지 않는다.
- SDK 설치·Doppler·runtime 설정·소스맵 업로드·실제 앱 오류·실기기·배포·rollback은 미실행이다.
- 관리자 Nitro/Workers 어댑터는 소스 기반 설계이며 실제 SDK 결합·CSRF·scope 격리는 구현 단계 gate다.
- 브랜치 동기화 후 제품 지침·모바일 버전·배포 입력을 재확인해야 한다.
- 변경량은 새 문서만의 origin/main 대비 예정 변경과 현재 stale 브랜치 전체 diff를 구분한다.

## 단계별 실행 기록 양식

각 앱 단계는 검사 명령·성공/실패·새 실행/캐시·미실행 이유·실제 base·추가/삭제 줄 수를 남긴다.
실제 오류는 프로젝트·환경·release·정제된 title·issue URL·원본 스택 확인 결과만 기록한다.
토큰·DSN 실제 값·원시 이벤트·사용자 데이터는 남기지 않는다.

## 회원 웹 준비 — 2026-12-05

- 사용자 승인으로 origin/main c9800764까지 fast-forward했다. 브랜치 이름은 유지했다.
- 문서 체크리스트 14개가 모두 완료 상태임을 확인하고 구현 전 지침과 기존 오류 경계를 읽었다.
- @sentry/react 11.23.0을 catalog에 고정하고 웹 dependency·lockfile만 갱신했다.
- pnpm 공급망 정책·24시간 release age를 유지했고 frozen-lockfile 설치가 통과했다.
- 웹 typecheck·build는 모두 새 실행으로 통과했다. Turbo 캐시를 사용하지 않았다.
- 빌드의 500 kB 초과 chunk 경고는 남아 있다. 런타임 import가 없어 이번 SDK가 번들에 연결되지는 않았다.
- SDK init·captureException·flush 등 실제 API import를 확인했다. 이벤트 수집은 시작하지 않았다.
- Modern Web Guidance 1.0.0에서 오류 보고·미처리 예외를 검색했으나 맞는 가이드는 없어 적용하지 않았다.
- 전체 check/build·Expo Doctor·실제 오류 전송·Doppler 변경·배포는 이번 준비 변경에서 미실행이다.
- 문서·의존성 준비를 첫 PR로 분리하고 이후 수집 로직과 배포 연동을 각각 별도 PR로 진행한다.

## 문서 커밋 준비 — 2026-12-05

- 의존성만 포함한 선행 커밋: 7f7497ee (`chore(web): Sentry SDK 의존성 추가`), 3개 파일 +93/-0줄.
- 이번 문서 커밋은 specs/033-sentry-error-monitoring의 9개 파일만 포함한다.
- 과거 문서 단계의 미실행 기록과 현재 SDK 설치·검증 완료 상태를 구분했다.
- 개발·운영 환경, PR Preview 제외, 리뷰·PR 분리, 원본 코드 복원과 배포 차단 요구를 재확인했다.
- 문서 포맷·상대 링크·placeholder·작업 ID 연속성·공백 검사 새 실행 통과. 문서 +580/-0줄, origin/main 대비 준비 PR 합계 +673/-0줄.
- 런타임 오류 수집·개인정보 필터 구현·Doppler 연결·소스맵 업로드·실제 배포는 아직 시작하지 않았다.
- 전체 check/build와 Expo Doctor는 이 문서 변경에서 실행하지 않는다. 웹 타입·빌드의 새 실행 결과는 위 준비 기록을 따른다.

## 회원 웹 수집 로직 — 2026-12-05

- 사용자 승인으로 70f1ef90에서 DongjaJ/sentry-web을 생성했다. 이 변경의 실제 base는 DongjaJ/sentry다.
- T007부터 T010: 명시적 초기화·오류 분류·허용 목록 정제·중복 제거와 Query/Mutation·오류 경계를 연결했다.
- SDK 11은 기존 sendDefaultPii·enableLogs 옵션 대신 dataCollection과 beforeSendLog·Metric을 사용한다.
- 기본 integration은 끄고 전역 오류만 연결했다. 콘솔·DOM breadcrumb·사용자·본문·첨부는 전송하지 않는다.
- 정책·SDK 전송·Provider·오류 경계·인증 회귀 8파일 28테스트와 웹 전체 101파일 912테스트 새 실행 통과.
- 웹 타입·변경 파일 lint·웹 build·포맷·공백 검사 새 실행 통과. Turbo 캐시 재사용 없음.
- 실제 앱 초기화 후 Chrome에서 임시 전역 예외를 발생시켜 YAPP-PLUS-WEB-1 한 건 수신을 확인했다.
- 오류 제목·메시지: Error: 예상하지 못한 웹 오류. https://yapp-0k.sentry.io/issues/7883752117/
- environment=development, app=web, runtime=browser, screen=/와 개발 번들 /src/main.tsx 스택을 확인했다.
- 시험 release는 web@70f1ef90f8cf327a23604a2b94bad18103e70c93이며 미커밋 작업 트리의 검증용 값이다.
- 개발 변환 번들 줄은 확인했지만 원본 줄 복원·프로덕션 소스맵·Doppler·배포·실기기는 아직 미검증이다.
- 최초 로컬 모킹은 API base URL 미설정으로 실패했다. 가짜 URL을 명시해 홈 title 로드까지 확인했으며 시각 QA는 미완료다.
- 임시 오류 trigger·로컬 수집 서버·시험 브라우저 탭은 정리했다. 제품 파일에 검증용 trigger는 남기지 않았다.
- 기본 수집 비활성 상태다. PR Preview의 배포 변수 차단·소스맵 업로드는 후속 배포 단계에서 검증한다.
- 전체 check/build·Expo Doctor는 이 웹 단계에서 실행하지 않았다. 기존 chunk 500 kB 경고가 남아 있다.
- 예정 PR base는 DongjaJ/sentry(70f1ef90)이며 후속 소스맵·배포 연동은 별도 PR로 유지한다.

## 2026-12-05 단순화 리뷰 반영

- 웹 런타임 설정은 활성화·필수 문자열·환경만 확인하고 불완전하면 수집을 건너뛴다. 설정 읽기부터 SDK 초기화까지 try 안에서 실행한다.
- 설정 누락 시 예외가 앱 시작으로 전파되는 회귀 테스트의 수정 전 실패·수정 후 통과를 확인했다.
- DSN 구조·release SHA 정규식·SDK debug ID 형식 검사를 제거했다. DSN 해석은 SDK, 배포 대상·release 검증은 후속 배포 단계가 맡는다.
- WeakSet 중복 제거는 SDK에 맡겼다. 예상 오류 판정은 beforeSend 한 곳으로 모으고 중복 beforeBreadcrumb 차단을 제거했다.
- 개인정보 허용 목록·정규화 경로·코드 URL 제한은 유지하고 전역 오류의 onerror/onunhandledrejection 구분은 보존한다.
- 인접 6파일 15테스트·웹 타입 검사·변경 파일 lint가 새 실행으로 통과했다. 캐시 재사용은 없다.
- 전체 node --run check·node --run build도 새 실행으로 통과했다. 테스트 222파일 2,176개, lint/typecheck 각 7개·build 3개 작업 모두 Turbo 캐시 재사용은 0개다.
- 전체 검증 중 관리자 Drawer 시험의 stderr와 기존 웹 chunk 경고가 출력됐으나 최종 exit code는 0이다. Expo Doctor·브라우저 시각 QA·Sentry 실수신 재검증은 이번 단순화에서 실행하지 않았다.

## 2026-12-05 전체 관측 범위 명세 개정

- 사용자 지시로 개발·운영 100% Tracing·Replay·지원 Profiling·진단 로그와 기본 integration·메시지·스택 보존을 명세·계획·계약·검증 안내에 반영했다. T035부터 T040을 미완료로 추가했다.
- 앞선 검증은 오류 전용 구현의 결과다. 확대 기능의 제품 코드·실수신·Replay 마스킹은 아직 구현/검증하지 않았다.
- 문서 포맷·상대 링크·중복 없는 작업 번호 40개·과거 제외 정책 제거와 명세 체크리스트를 확인했다. 이번 변경은 문서만 수정하므로 제품 테스트·빌드·실수신을 재실행하지 않았다.

## 2026-12-05 T035 기본 오류 진단 복원

- 문서 9개는 7ed9340b에 커밋했다. 기본 integration을 복원하고 메시지·외부 스택·함수명·cause·SDK 진단 필드를 보존하며 민감 필드만 정제한다.
- Console·Dedupe는 원문 제외·별도 오류 건수 계약상 제외했다. BrowserSession은 실제 SDK 세션 envelope에 setUser의 시험 식별값이 노출돼 제외했으며 T036에서 별도 전송 경로 검증 대상으로 둔다.
- T036의 Tracing·Replay·Profiling·로그 활성화는 미구현이다. 이번 단계는 기본 오류 진단 복원이며 이전 100% 확대 검증을 완료한 것으로 보고하지 않는다.
- 전체 check/build 통과: 웹 101파일 912테스트·lint·타입·빌드는 새 실행, 다른 앱/패키지는 Turbo 캐시 재사용(각 6/7·6/7·4/5·2/3). 마지막 SDK 전송 assertion 보강 후 해당 테스트도 새 실행 통과했다. 실수신·시각 QA·Expo Doctor는 이번 단계에서 미실행이다.
- 2026-12-05 커밋 전 리뷰에서 JSON password/access_token·URL userinfo 정제 누락을 수정하고 원문 보존·민감값 제거 검증을 보강했다. SDK 시험 transport는 전송 계약의 최소 타입을 사용한다.

## 2026-12-05 T036 전체 관측 설정·정제

- 사용자 승인으로 77424de8에서 DongjaJ/sentry-observability를 생성했다. 예정 PR base는 DongjaJ/sentry-web이며 commit·push·PR 생성은 수행하지 않았다.
- 개발·운영 trace·Replay 세션/오류·지원 profile 샘플링을 1로 설정하고 로그·정제된 네트워크/탐색 breadcrumb를 복원했다. 로컬·테스트·Preview 기본 비활성화는 유지한다.
- 실제 SDK 메모리 transport에서 최초·사용자 갱신 세션의 did/IP 제거, span·로그·오류 수신·정제와 동일 객체 중복 제외를 확인했다. 당시 Replay metadata/녹화 정제 시험은 아래 기본 transport 전환으로 대체했다.
- 녹화·profile 설정은 연결했지만 실제 플랫폼 수신은 미검증이다. Chrome 제어 연결이 실패해 로컬 녹화·profile·시각 QA를 완료하지 못했다. 로컬 ingest는 수신 없이 종료했고 임시 trigger·서버를 정리했다. 제품 코드에는 시험 trigger가 없다.
- 당시 미압축 녹화 transport 정제 구현은 아래 리뷰에서 제거했다. 실제 마스킹 재현은 T037에서 확인한다.
- 전체 check/build 통과. 웹 102파일 916테스트·lint·타입·빌드는 새 실행, 다른 앱/패키지는 Turbo 캐시 재사용(lint/typecheck 각 6/7·test 4/5·build 2/3)이다. Expo Doctor는 모바일 변경이 없어 미실행이다.
- 웹 주 진입 번들은 gzip 264.37 kB에서 335.98 kB로 증가했다. 기존 500 kB chunk 경고가 남으며 실제 로딩·기록 성능은 추가 확인이 필요하다.

## 2026-12-06 API URL 정제 단순화

- API 경로 조각 허용 목록을 제거하고 `/api/:path`로 통일했다. 새 API·허용 단어와 같은 식별자·query/hash가 포함된 URL과 네트워크 breadcrumb를 회귀 검증한다. 엔드포인트별 경로 구분은 제외하며 요청 방식·상태·시간과 오류 메시지·스택의 기존 정책을 유지한다.
- 관련 4파일 12테스트·웹 타입 검사·변경 코드 lint·4파일 포맷을 새 실행해 통과했다. Turbo 캐시는 사용하지 않았다. 이번 경로 정제 변경에는 전체 check/build·실제 브라우저 수집을 다시 실행하지 않았다.

## 2026-12-06 Replay 기본 transport 전환

- 사용자 리뷰에 따라 자체 transport·재귀 녹화/profile 정제·DOM 속성 허용 목록·미압축 설정과 해당 전송 형식 테스트를 제거했다. SDK 기본 transport·압축과 텍스트/입력 마스킹·미디어 차단·본문 수집 비활성화는 유지한다.
- 공식 event processor로 Replay 메타데이터의 사용자 정보·URL·탐색 이름을 정제하고 beforeAddRecordingEvent로 추가 네트워크/탐색 자료만 남긴다. 세션·span·로그의 기존 정제는 유지한다.
- 녹화 내부 페이지 URL·일부 DOM 속성·CSS 배경 이미지는 일괄 정제하지 않는다. 실제 브라우저에서 민감값과 필요한 data-sentry-block 적용을 점검해야 하며 실제 Replay/profile 수신은 미검증이다.
- 관련 4파일 11테스트·웹 타입 검사·monitoring lint·변경 파일 포맷을 새 실행해 통과했다. Turbo 캐시는 사용하지 않았다. 이번 단순화 뒤 전체 check/build·실제 브라우저 수집은 재실행하지 않았다. 기존 번들 수치는 단순화 이전 측정값이다.

## 2026-12-06 진단 정보 보존 범위 확대

- 제품 코드의 Sentry 직접 호출은 초기화 operation 로그와 오류 보고뿐이며 setUser·원문 본문 첨부는 없다. 사용자·계좌·인증·본문 필드 제외와 문자열 민감값·URL 정제를 유지하면서 span·로그의 속성 허용 목록과 span links 삭제를 제거했다.
- Replay 추가 이벤트를 최소 필드로 재구성하지 않는다. 성능 상세값·원래 설명·설정 이벤트와 SDK 메타데이터의 context·태그·정규화한 탐색 이름을 보존한다. 콘솔·DOM breadcrumb 원문은 계속 제외한다.
- 알려지지 않은 속성·중첩 자료를 모두 제거하지 않으므로 개인정보를 임의의 진단 속성에 넣어도 차단된다고 보장하지 않는다. 오류 beforeSend의 기존 사용자·요청·extra·context 제한은 이번 수정 범위에서 유지했다.
- 관련 4파일 12테스트·웹 타입 검사·monitoring lint·변경 파일 포맷을 새 실행해 통과했다. Turbo 캐시는 사용하지 않았다. 전체 check/build·실제 브라우저 Replay/profile 수신은 이번 수정에서 재실행하지 않았다.

## 2026-12-07 내부 회원 ID 연결

- 사용자 승인으로 내부 회원 ID 수집을 허용했다. 앱 Provider가 확정한 인증 cache를 구독해 최초 복원·로그인·승인 대기·계정 전환을 setUser({ id })로 연결한다. 일시 실패·취소는 유지하고 로그아웃·탈퇴·재인증 필요·cache 제거·구독 해제는 해제한다. 이름·이메일·전화번호·토큰·native 세션 ID는 첨부하지 않는다.
- 오류·Replay의 user.id와 span·로그의 user.id 속성을 보존한다. BrowserSession은 전송 직전 현재 ID로 did를 맞춰 SDK 세션에 남은 이전 사용자·이메일을 보내지 않으며 IP는 계속 제외한다.
- 기존 검증 기록의 사용자 ID·did 제외 정책은 이번 변경으로 대체한다. 실제 SDK 메모리 전송에서 내부 ID 보존·로그아웃 후 did 해제·이메일/IP/인증정보 제외를 검증하며 실제 플랫폼의 회원별 오류·Replay 연결은 미검증이다.
- 관련 6파일 15테스트·웹 타입 검사·변경 코드 lint·포맷을 새 실행해 통과했다. Turbo 캐시는 사용하지 않았다. 전체 check/build·실제 로그인 브라우저의 Sentry 수신은 이번 변경에서 실행하지 않았다.
- 커밋 전 웹 전체 테스트를 새 실행해 103파일 917테스트 통과를 확인했다. 사용자 ID 작업 번호는 기존 관리자 T038과 겹치지 않도록 T041로 정정하고 수집 계약에도 내부 ID 허용·기본 Replay 전송 정책을 반영했다.

## 2026-12-07 웹 배포·소스맵 설정

- 이전 단계는 dc7136d3(관측 기능)·09310a9f(회원 ID)·eab94d4e(문서)로 나눠 커밋했다. DongjaJ/sentry-web 대비 649줄이며 hook이 통과했다. 사용자 승인으로 eab94d4e에서 DongjaJ/sentry-web-delivery를 생성했다. 후속 base는 DongjaJ/sentry-observability이며 이번 단계는 미커밋·미푸시·PR 미생성이다.
- 배포별 환경·SHA release·hidden map과 Turbo 입력, 고정 CLI의 inject→upload→map 삭제를 연결했다. 업로드 토큰은 빌드에서 제거하고 업로드 단계만 사용한다. 개발·운영 게시 전 업로드 실패를 전파하며 Preview는 설정 없이 비활성화한다.
- 새 활성화 빌드에서 원본 소스를 포함한 map 4개를 생성했다. 실제 CLI inject로 JS/map debug ID 4쌍 일치를 확인했다. 충돌하는 활성화 값을 넣은 Preview 빌드도 map 0개와 SDK 활성화 false를 확인했다. 가짜 공개 DSN을 사용했으며 업로드·제품 배포는 실행하지 않았다.
- 업로드 실패 시 게시 미호출·map 보존/재시도·Preview 제외·실제 build 자식 프로세스 토큰 제외 등 6개 자동 시험을 새 실행해 통과했다. Vercel prebuilt static 산출물·실제 Sentry 업로드는 아직 미검증이다.
- 브라우저 inventory는 browser access host unavailable로 실패했다. 관련 사용자 탭을 조작하지 않았으며 실제 Replay/profile·회원별 연결·원본 오류 위치 검증은 T014/T037로 남긴다. Expo Doctor는 모바일 변경이 없어 실행하지 않았다.
- 전체 node --run check와 node --run build가 통과했다. lint/typecheck 각 7태스크·테스트 5태스크(총 2,181개)·빌드 3태스크는 모두 새 실행이며 Turbo 캐시 재사용은 0건이다. 새 배포 스크립트 타입·lint·6테스트도 별도로 통과했다.
- 같은 공개 환경의 웹 Turbo 빌드는 첫 실행 1태스크 새 실행, 두 번째 실행 1태스크 캐시 재사용이었다. 캐시에서 업로드 전 map 4개를 복원했고 debug ID 주입은 캐시 밖 단계로 남는 것을 확인했다.
- 로컬 wrangler/workerd의 /my/123 응답에서 HTTP 200과 Document-Policy: js-profiling을 확인하고 서버를 종료했다. Vercel composite shell 구문도 확인했다. actionlint는 기존 deploy-preview.yml의 SC2129 스타일 경고를 제외하면 통과하며 해당 기존 코드는 변경하지 않았다.
- Doppler는 값 없이 이름만 조회했다. dev/prd 모두 VITE_SENTRY_WEB_DSN·SENTRY_AUTH_TOKEN이 없어 실제 업로드·배포 검증을 진행하지 않았다. 이 두 설정을 준비하기 전에 main에 적용하면 웹 배포가 의도대로 차단된다. 외부 설정은 변경하지 않았다.

## 2026-12-07 배포 스크립트 제거

- 사용자 리뷰에 따라 별도 배포 실행 파일·6개 테스트·TypeScript 설정과 루트 typecheck 변경을 제거했다. 앞 절의 배포 스크립트 테스트 기록은 제거 전 구현에 해당한다.
- 기존 Actions에 공개 환경·SHA release 주입과 고정 CLI의 inject→upload→map 삭제를 직접 연결했다. 빌드에서는 업로드 토큰을 제외하고, Vite는 활성 빌드에 필요한 DSN·release 유무만 확인한다. Preview 강제 비활성화·Turbo 캐시 밖 업로드·게시 차단은 유지한다.

## 2026-12-07 PR Preview 배포 제거

- 사용자 지시로 deploy-preview.yml을 제거했다. 유일한 소비자가 사라진 deployment-config-changed action과 Vercel action의 Preview 분기·environment/git-branch 입력을 함께 정리했다. README·현재 Sentry 명세/계약에도 반영했다. 과거 기능 명세의 구현 이력은 수정하지 않았다.
- PR CI·개발 Cloudflare·운영 Vercel·Storybook·모바일 EAS preview는 유지한다. 이미 생성된 원격 Preview 배포나 Vercel Git 연동 설정은 변경하지 않았다.
- 별도 테스트 파일 없이 실제 Actions 셸 명령을 가짜 CLI로 치환해 웹 정상/업로드 실패·관리자 정상·개발 업로드 실패 4경로를 새 검증했다. 업로드 실패 시 게시 미호출·map 보존, 성공 후 map 삭제, 관리자 업로드 미호출, 빌드 토큰 제외가 통과했다. 격리 검증용 임시 디렉터리는 종료 시 제거했다.
- 웹 타입·Vite lint와 활성/Preview 빌드를 새 실행해 통과했다. 활성 빌드는 map 4개, Preview는 map 0개·수집 false를 확인했다. 변경 workflow actionlint·셸 검사가 경고 없이 통과했고 기존 Preview SC2129 경고도 workflow 제거로 사라졌다.
- 전체 check/build는 앞 단계 결과이며 이번 단순화/Preview 제거 뒤에는 재실행하지 않았다. Turbo 캐시를 재사용한 검증은 없다. 실제 업로드·플랫폼 수신은 Doppler 설정 부재로 여전히 미검증이며 원격 설정·배포·commit·push는 수행하지 않았다.
- 전체 workflow actionlint도 확인했으나 변경하지 않은 모바일 3개 workflow의 기존 xcode-27 사용자 정의 runner 라벨을 인식하지 못해 실패했다. 이번 변경 대상 CI·Deploy Manual 검사는 통과했으며 모바일 설정은 수정하지 않았다.

## 2026-12-07 커밋 후 웹 설정·실제 소스맵 업로드

- c6a52734(배포 설정)·fc6cd413(문서)로 커밋했고 Git hook이 통과했다. DongjaJ/sentry-observability 대비 변경은 423줄이며 push·PR·제품 배포는 수행하지 않았다.
- Sentry의 기존 yapp-plus-web 활성 공개 DSN을 확인하고 Doppler yapp-plus의 dev/prd에 VITE_SENTRY_WEB_DSN을 연결했다. 재조회해 프로젝트와 값이 일치하는지 확인했으며 값은 저장소·로그에 기록하지 않았다.
- Doppler dev/prd에는 SENTRY_AUTH_TOKEN이 없어 사용자에게 CI용 조직 토큰 등록을 요청했다. 현재 CLI의 조직 토큰 관리 API는 404였으며 새 토큰을 생성하거나 기존 개인 로그인 토큰을 복사하지 않았다.
- CI 토큰과 별개로 기존 CLI 로그인으로 실제 개발 웹을 빌드하고 @sentry/cli@4.6.0으로 inject→upload --no-rewrite --wait=60을 실행해 yapp-0k/yapp-plus-web에 소스맵 4개 업로드를 확인했다. release는 web@fc6cd4139175fb2242ac6569995e98a12e5fdf4d다. JS/map debug ID 4쌍 일치 후 공개 dist의 map을 삭제했다.
- 앞 절의 실제 업로드 미검증 상태는 이 결과로 대체한다. GitHub Actions의 CI 전용 토큰 업로드·배포 플랫폼 수신·브라우저 오류의 원본 위치·Replay/profile·회원별 연결은 아직 미검증이며 T014/T037은 미완료로 유지한다. 이번 작업은 새 실행이며 Turbo 캐시를 사용하지 않았다.

## 2026-12-07 CI 토큰·실제 브라우저 수신 검증

- 사용자가 Doppler dev/prd에 등록한 SENTRY_AUTH_TOKEN의 존재를 값 출력 없이 확인했다. 각 환경에서 빌드 토큰을 제외한 새 빌드→고정 CLI inject→등록 토큰으로 upload --no-rewrite --wait=60을 실행해 환경별 4개 업로드 성공과 공개 map 삭제를 확인했다. 개인 CLI 로그인으로만 성공한 이전 결과와 구분한다. 실제 GitHub runner/Vercel prebuilt/제품 배포 검증은 남아 있다.
- 로컬 실제 웹 앱의 Sentry 초기화 로그 2건과 pageload trace 2건(/, 약 368ms·1,188ms), development·동일 release의 Replay 1건(3구간·49이벤트)을 Sentry API에서 확인했다. trace ID는 57a6cd004aa44ab4a664a0b1c7294742와 6adb4b9acbec4221aded667921d0586b이며 Replay ID는 5a82e1a45f7a43a09c2cd2dae85ce49e다.
- 실제 rrweb 녹화를 내려받아 가짜 이메일/입력 원문 미포함, input 2개의 별표 마스킹, 미디어 차단 placeholder 24개를 확인했다. 이 검증은 실제 고객 데이터 대신 정적 fixture·가짜 개인정보만 사용했다. 시각 재생 품질은 확인하지 못했다.
- Chrome 별도 검증 창은 열었으나 자동화 화면의 앱 본문이 검게 표시되고 입력 제어가 불안정했다. 이후 native 제어도 timeout/noWindowsAvailable로 중단돼 오류 trigger·원본 스택·profile·실제 계정 전환 확인을 완료하지 못했다. 이를 수신 성공으로 대체하지 않으며 T014/T037은 미완료다.
- 임시 main.tsx trigger는 빌드 직후 원본으로 복원했고 Git diff 없음으로 확인했다. 최종 dist도 검증 코드·map 없는 비활성 정상 빌드로 복원하고 로컬 서버를 종료했다. 네이티브 제어 오류로 검증 창 종료 확인은 완료하지 못했다.
- Replay 메타데이터의 user 식별값·이메일·IP는 비어 있었지만 서버 추정 geo 값이 존재했다. 값은 출력/기록하지 않았다. 공식 서버 개인정보 문서에 따라 yapp-plus-web의 scrubIPAddresses를 false→true로 변경하고, 기존 null이던 relayPiiConfig에 $user.geo.**의 anything/remove 규칙만 추가해 API 재조회로 설정을 확인했다. user.id와 다른 진단 필드는 유지한다. 신규 이벤트에서의 효과 재검증과 기존 검증 Replay의 비소급 상태는 남아 있다.
- 위 검증은 모두 새 실행이며 Turbo 캐시를 사용하지 않았다. 제품 코드는 변경하지 않았으므로 전체 check/typecheck/test를 반복하지 않았다. 실제 배포·push·PR·추가 commit은 수행하지 않았다.

## 2026-12-07 관리자 프레임워크 준비 — T015

- 사용자 승인으로 웹 검증 문서 3개를 e1fddfb0으로 커밋하고 Git hook 통과를 확인했다. 해당 커밋에서 DongjaJ/sentry-admin을 생성·전환했으며 후속 PR base는 DongjaJ/sentry-web-delivery다. origin/main은 6c6edebb로 확인했으며 merge/rebase는 수행하지 않았다.
- 공식 Sentry TanStack Start 안내의 최소 Start 1.169.0을 적용했다. Router는 Start가 직접 사용하는 1.170.43으로 맞추고 Nitro 3.0.260903-beta·기존 진입점·CSRF 설정을 유지했다. SDK 의존성과 관측 코드는 아직 추가하지 않았다.
- 두 SDK 11.23.0을 격리된 lockfile에서 추가 검토한 결과, Start 업그레이드까지 합친 lockfile 변경만 추가 773줄·삭제 30줄이었다. 800줄 제한을 지키도록 T015를 먼저 리뷰하고 SDK 설치·연결은 후속 PR로 분리한다. 격리 검토 결과는 저장소 lockfile에 반영하지 않았다.
- node --run typecheck의 7태스크 모두 새 실행·캐시 0건으로 통과했다. 관리자 Vitest 81파일·783테스트와 관리자 oxlint --deny-warnings도 새 실행으로 통과했다.
- Doppler dev 입력으로 업로드 토큰을 제외하고 Vercel·Cloudflare preset을 각각 새 빌드해 통과했다. Vercel 생성 handler를 Node에서 실행하고 Cloudflare 생성 산출물을 wrangler 4.169.1의 로컬 workerd에서 실행해 각각 /login 200·없는 경로 404와 HTML 응답을 확인한 뒤 종료했다. 제품 배포나 소스맵 업로드는 수행하지 않았다.
- Sentry 결합 후 CSRF·요청 scope 격리·Node import의 Worker 유입·실제 오류 수신은 T016 이후 검증으로 남긴다. 전체 check/build는 CI 대상이므로 반복하지 않았고 모바일 변경이 없어 Expo Doctor는 실행하지 않았다. 이번 관리자 변경은 아직 미커밋·미푸시·PR 미생성이다. 의존성 업그레이드 실패 시 이 준비 변경을 되돌려 기존 버전으로 복구한다.

## 2026-12-07 관리자 SDK 설치·Nitro 호환성 검증

- 사용자 승인으로 T015 변경을 3e666869로 커밋했고 hook이 통과했다. 이어 해당 커밋에서 DongjaJ/sentry-admin-sdk를 생성·전환했으며 PR base는 DongjaJ/sentry-admin이다.
- @sentry/tanstackstart-react·@sentry/cloudflare 11.23.0을 catalog로 고정해 관리자에 설치했다. 기존 release age·설치 스크립트 보호를 유지했고 예외를 추가하지 않았다. 제품 초기화·공개 환경 설정은 아직 연결하지 않았다.
- 임시 src/server.ts에서 Nitro가 제공한 runtime.cloudflare.env/context를 Worker withSentry에 전달했다. 로컬 workerd에서 바인딩 값 보존, waitUntil 완료, 겹쳐 실행한 alpha/beta 두 요청의 scope 태그와 캡처 오류 태그 일치를 확인했다. 가짜 DSN과 메모리 전송기만 사용했으며 Sentry 외부 전송은 하지 않았다. SDK 프록시 객체의 동일성은 요구하지 않았다.
- Worker SDK를 포함한 Cloudflare 산출물에서 /login 200·없는 경로 404의 HTML 응답을 확인했다. @sentry/node 및 node:inspector/child_process/fs 정적 import 검색은 0건이었다. 이 검색만으로 모든 Node 의존성 부재를 단정하지 않으며 실제 workerd 실행 결과를 함께 근거로 삼는다.
- Node SDK의 비활성 init·wrapFetchWithSentry를 연결한 임시 진입점도 Vercel preset 빌드와 실제 생성 handler의 /login 200·없는 경로 404 검증을 통과했다. 이 검증은 활성 수집·서버 함수 middleware·CSRF 검증을 대신하지 않는다.
- 임시 진입점은 각 빌드 직후 제거했고 검증 서버를 종료했다. 정상 진입점으로 두 preset 산출물을 다시 빌드했고 산출물의 검증 trigger 검색 결과 0건을 확인했다. T016의 실제 어댑터·T017의 alias·이후 정제/인증 연결은 다음 구현에서 검증하며 완료 처리하지 않는다. 업그레이드 준비 PR과 별도로 이 설치 변경을 되돌리면 SDK 추가 전으로 복구할 수 있다.
- 관리자 타입 검사·실제 라우트 트리 테스트 1파일/116테스트·변경 파일 포맷 검사가 새 실행으로 통과했다. 모든 빌드는 직접 실행했으며 Turbo 캐시 재사용은 없다. 전체 check/build·전체 관리자 테스트·Expo Doctor는 이번 의존성 추가에서 반복하지 않았다. base 대비 추가·삭제 합계는 466줄이며 미커밋·미푸시·PR 미생성이고 실제 배포·Sentry 계정 설정 변경도 수행하지 않았다.

## 2026-12-07 Cloudflare 어댑터 모듈 — T016

- 사용자 승인으로 SDK 설치·검증 변경 6개 파일을 0bdfc6c3으로 커밋했고 Git hook이 통과했다. 브랜치는 DongjaJ/sentry-admin-sdk이며 base는 DongjaJ/sentry-admin을 유지한다.
- server-cloudflare.ts에 Nitro request의 runtime.cloudflare.env/context를 검증해 Worker SDK로 전달하는 어댑터를 추가했다. 설정 읽기·SDK 실패는 기존 요청 처리를 유지하고, 요청별 응답 Promise를 재사용해 서버 처리를 반복하지 않는다. 원래 앱 오류는 같은 Promise의 거부로 전파하며 Start opts의 nonce·inlineCss 등을 변경하지 않는다.
- 어댑터 모듈을 실제 임시 Start 진입점에 연결한 Cloudflare 새 빌드와 로컬 workerd 검증이 통과했다. 겹치는 alpha/beta 요청의 scope·오류 태그 격리, runtime 바인딩 값·waitUntil 완료, opts의 nonce 보존, /login 200·없는 경로 404 HTML 응답을 확인했다. 가짜 DSN·메모리 전송기만 사용해 외부 수신·제품 배포는 실행하지 않았다. Worker 산출물의 @sentry/node·node:inspector/child_process/fs 정적 import 검색도 0건이었다.
- 인접 테스트 6개는 설정/SDK 실패 시 응답 유지, Nitro 컨텍스트 없는 요청, Start opts 전달, 앱 오류 전파와 SDK가 앱 실행 뒤 실패할 때의 중복 실행 방지를 새 실행으로 확인했다. 관리자 타입 검사·변경 파일 lint/포맷도 통과했다. 최초 테스트 실행은 모듈 부재로 실패한 뒤 구현 후 통과했으며 작성 중 발견한 테스트 opts 타입·lint 오류도 수정했다.
- 임시 src/server.ts는 제거했고 검증 서버를 종료했다. 정상 진입점으로 산출물을 다시 빌드했고 검증 trigger 검색 결과 0건을 확인했다. 제품 진입점 상시 연결·Node/Worker alias·서버 함수/CSRF·개인정보 정제·활성화는 다음 단계로 남긴다. 어댑터와 테스트를 제거하면 이 단계 이전으로 복구하며 배포 상태는 바뀌지 않았다.
- 이번 단계는 모두 새 실행이며 Turbo 캐시 재사용은 없다. 전체 check/build·전체 관리자 테스트·Expo Doctor·실제 플랫폼 수신은 실행하지 않았다. 새 모듈·테스트를 포함한 base 대비 총 변경량은 618줄이며, 어댑터 단계 변경은 미커밋·미푸시·PR 미생성이다.

## 2026-12-07 어댑터 장애 처리 단순화

- 사용자 리뷰에 따라 요청 실행 전체의 fallback과 응답 Promise 재사용을 제거했다. 앱이 소유한 설정 읽기·withSentry 래퍼 구성만 try/catch로 보호하고 실제 SDK fetch는 밖에서 호출한다. SDK 실행 중 오류를 잡아 앱 요청을 다시 실행하지 않는다. 앞 절의 Promise 재사용·SDK 실행 뒤 응답 복구 설명은 제거 전 구현 기록이다.
- 고정 SDK 11.23.0의 core transport와 Cloudflare flushAndDispose에서 전송 실패·정리 오류를 처리함을 소스로 확인했다. 모든 내부 예외가 차단된다고 가정하지 않으며, 해당 처리를 앱에서 중복 구현하지 않는다.
- 과도한 복구 동작을 가정한 테스트를 제거하고 앱이 소유한 설정·래퍼 구성 실패, runtime 바인딩·opts 전달, 앱 오류 전파를 검증한다. 관련 5테스트·관리자 타입 검사·변경 파일 lint/포맷이 새 실행으로 통과했다. 전체 검사·제품 배포·외부 Sentry 수신은 수행하지 않았다.
- 단순화한 모듈을 연결한 새 Cloudflare 빌드·workerd에서 병렬 오류 태그 격리·바인딩·waitUntil·nonce·SSR 200/404를 다시 확인하고 서버를 종료했다. 임시 진입점 제거 후 정상 산출물도 재빌드했다. Turbo 캐시 재사용은 없으며 현재 총 변경량은 base 대비 609줄이고 미커밋 상태다.

## 2026-12-07 관리자 서버 연결 — T017·T018/T019 서버 부분

- 사용자 승인으로 어댑터 단계는 244255a0으로 커밋했고, 해당 커밋에서 DongjaJ/sentry-admin-monitoring을 생성했다. PR base는 DongjaJ/sentry-admin-sdk이며 push·PR·제품 배포는 수행하지 않았다.
- 서버 진입점과 Node/Worker build alias를 연결했다. Node는 공식 sentryTanstackStart 플러그인의 Nitro 시작 훅·instrument.server.ts에서 첫 요청 전에 초기화하고 공식 request/function middleware를 사용한다. 플러그인의 소스맵 처리·release 생성·telemetry는 비활성화했다. 업로드 토큰은 빌드에서 제거했으며 업로드는 배포 단계 작업으로 남긴다. 토큰 부재에 관한 SDK 플러그인 경고는 출력되지만 빌드는 통과했다.
- Worker는 기존 Nitro 요청 어댑터와 @sentry/cloudflare만 사용하며 Start가 소비하는 함수 오류는 요청 scope의 middleware에서 보고한다. 설정·래퍼 구성만 보호하고 요청 실행 전체의 fallback은 추가하지 않았다. disabled 설정에서는 Worker SDK 초기화도 건너뛴다.
- custom start.ts에 CSRF middleware를 명시했고 createIsomorphicFn으로 서버 middleware를 브라우저에서 제외했다. 두 preset의 브라우저 산출물에서 @sentry/node·@sentry/cloudflare·node:async_hooks 검색 결과 0건을 확인했다. Worker 산출물의 @sentry/node·node:inspector/child_process/fs 정적 import 검색도 0건이었다.
- 서버 설정은 SENTRY_ENABLED·SENTRY_ENVIRONMENT·SENTRY_RELEASE·SENTRY_ADMIN_DSN을 읽는다. development/production만 명시적으로 활성화하며 오류·trace·명시적 로그를 수집한다. 오류의 메시지·외부 스택·debug ID·내부 user.id는 유지하고 인증/본문/사용자 부가정보·URL query/hash·span 및 link/로그의 민감 속성을 정제한다. 서버의 네트워크 오류를 모바일 오프라인으로 추정해 제외하지 않는다.
- 실제 두 preset에 임시 API route·POST 서버 함수를 빌드해 검증했다. 가짜 DSN과 메모리 전송기로 Node·workerd 모두에서 origin 불일치/누락 403, 같은 origin 함수 실행, 병렬 alpha/beta의 회원 ID·오류 태그 격리와 오류별 1회 보고, 인증 만료 제외, trace·로그 envelope, 민감 fixture 문자열 미포함을 확인했다. 서버 함수 예외는 Start RPC의 직렬화 오류로 HTTP 200 응답 안에 전달되며 이를 정상 성공으로 해석하지 않았다. 외부 Sentry 전송은 하지 않았다.
- Node 검증에서 시작 번들과 SSR 번들의 ApiError 클래스가 달라 instanceof 비교가 실패하는 것을 발견했다. 재현 테스트의 수정 전 실패를 확인한 뒤 Error의 공개 name/status 계약으로 분류해 인증 만료가 제외되는 것을 실제 Node 산출물에서도 확인했다. 일반 코드 오류에 status만 있는 경우는 유지한다.
- 초기 서버 테스트 22개와 라우팅 116개(총 138개)를 새 실행해 통과했고, Worker 비활성 초기화 생략 보완 후 서버 테스트 23개를 다시 새 실행해 통과했다. 관리자 타입·변경 파일 lint/포맷도 새 실행으로 통과했다. Turbo 캐시 재사용은 없으며 전체 check/build·전체 관리자 테스트·Expo Doctor는 반복하지 않았다.
- 임시 API route·함수·전송기·SDK export를 제거하고 routeTree는 빌드로 다시 생성했다. 정상 두 preset 빌드 후 검증 trigger 검색 결과 0건을 확인했다. SENTRY_ENABLED=false의 생성 Node handler에서도 /login 200·없는 경로 404·CSRF 403을 확인했다. 검증 서버는 종료했다.
- 이번 단계 중 sentry-cli 스킬과 sentry init 안내를 확인하고 sentry docs로 현재 설정을 조회했다. 스킬 확인 전 작업은 공식 문서·고정 SDK 소스 검토를 기준으로 했다. 기존 프로젝트·기능·샘플링 합의는 유지하며 새 계정·원격 설정 변경은 수행하지 않았다.
- 브라우저 초기화·Query/인증 연결, 배포 runtime 설정·소스맵 업로드, 실제 프로젝트의 오류/trace/로그 수신, 관리자 프로젝트의 서버 개인정보 설정과 Node profiling 지원 검증은 남아 있다. 이 서버 단계를 전체 Sentry 도입 완료로 간주하지 않는다. 문제 시 이 변경을 되돌려 기존 기본 Start 진입점·CSRF 동작으로 복구하며 실제 배포 상태는 바뀌지 않았다.
- 최종 정상 Worker 산출물에서도 /login 200·없는 경로 404·origin 불일치/누락 POST 403을 확인하고 서버를 종료했다. 현재 base 대비 변경량은 생성 파일·테스트·문서를 포함해 663줄이며 미커밋 상태다. 650줄을 넘어 다음 브라우저·배포 구현은 별도 PR로 분리한다.

## 2026-12-07 서버 모듈 선택을 dynamic import로 단순화

- 사용자 리뷰에 따라 #monitoring/server alias와 tsconfig paths 매핑을 제거했다. tsconfig는 기존 상태로 복원했고 Vite는 NITRO_PRESET으로 정하는 SENTRY_CLOUDFLARE_BUILD 상수만 제공한다. 타입 선언은 vite-env.d.ts에 두고 실제 두 파일을 상대 경로 dynamic import로 선택한다. 앞 절의 alias 설명은 이전 구현 기록이다.
- server.ts는 모듈 로딩·handler 구성을 한 번 시작하고 요청에서는 준비된 handler를 await한다. start.ts도 같은 빌드 상수를 사용하며 createIsomorphicFn의 서버 분기 안에 import를 유지한다. Node의 Nitro 시작 훅 초기화·CSRF·기존 개인정보 정책은 유지한다.
- 관리자 타입·변경 파일 lint/포맷·서버 테스트 23개와 두 preset 빌드를 모두 새 실행해 통과했다. Worker 산출물의 Node SDK/제한된 Node import와 두 브라우저 산출물의 서버 SDK 표식 검색 결과는 0건이었다. 빌드 상수와 이전 alias 문자열도 서버 산출물에 남지 않았다.
- 생성 Node handler와 로컬 workerd에서 각각 /login 200·없는 경로 404·origin 불일치/누락 POST 403을 확인하고 서버를 종료했다. Turbo 캐시 재사용은 없다. 활성 오류·trace·로그 envelope와 병렬 scope 검증은 앞 단계 결과이며 이번 로딩 변경 뒤에는 재실행하지 않았다. 전체 check/build·실제 Sentry 수신·제품 배포·commit·push는 실행하지 않았다.
- 사용자 승인으로 서버 코드·설정·테스트 13개 파일을 3e49672c로 커밋했고 format/lint/commitlint hook이 통과했다. 문서는 별도 커밋으로 나누며, 후속 브라우저 초기화·Query/오류 경계 연결은 PR 크기 제한에 따라 분리한다.

## 2026-12-07 관리자 브라우저 연결·실패 테스트 수정

- 서버 코드는 3e49672c, 문서는 4da2432f로 분리 커밋했고 사용자 승인으로 해당 지점에서 DongjaJ/sentry-admin-browser를 생성·전환했다. PR base는 DongjaJ/sentry-admin-monitoring이다. 브라우저 단계 변경은 아직 미커밋·미푸시·PR 미생성이다.
- instrument.client.ts를 hydration 전에 불러와 오류·trace·Replay·지원 browser profiling·명시적 로그를 개발/운영 1.0 정책으로 구성했다. 공통 정제를 policy.ts·observability.ts에서 공유하고 SDK 기본 전송·압축·Replay 마스킹·미디어 차단을 유지했다. 내부 관리자 ID를 토큰에서 추정하거나 별도 저장하는 기능은 추가하지 않았다.
- 공유 Provider·Query·Router는 SDK 없는 report-error.ts를 사용하고 브라우저 초기화가 보고/추적 함수를 등록한다. API interceptor는 원본 오류를 반환해 로그인처럼 실패를 결과값으로 변환하는 경로도 보고하며 Query/Mutation·React 오류 콜백은 같은 원본 오류를 전달한다. SDK 동일 객체 중복 제거를 사용하며 별도 중복 저장소는 만들지 않았다. 비활성이면 React 기본 오류 콜백과 기존 화면 복구를 유지한다.
- 처음 실행한 30테스트 중 2개가 실패했다. React 오류 callback mock이 두 번째 React 정보 인자까지 capture spy에 넘긴 문제와 Providers import가 기본 API 주소를 다시 설정해 로그인 요청이 mock 주소를 벗어난 문제였다. mock은 원본 오류만 위임하고, 로그인 테스트는 VITE_API_BASE_URL을 mock 주소로 stub한 뒤 client 설정도 확인하도록 수정했다. 환경 stub은 테스트 종료 시 복원한다.
- 수정 후 브라우저 7테스트가 2.32초에 통과했고 서버 관련 테스트를 포함한 3파일/30테스트도 2.10초에 새 실행으로 통과했다. 기존 로그인·세션·라우팅 3파일/131테스트, 관리자 타입 검사·변경 파일 lint/포맷도 새 실행으로 통과했다. SDK 초기화·수집 실패가 제품 오류로 전파되지 않는 경우와 Replay 메타데이터·오프라인 분류를 포함한다.
- Node·Cloudflare preset을 각각 새 빌드해 통과했다. 두 런타임의 /login 200·없는 경로 404·CSRF 403과 Document-Policy: js-profiling을 확인했다. Worker의 Node SDK/제한된 Node import와 브라우저의 서버 SDK 표식 검색 결과 0건을 확인했고 검증 서버를 종료했다. VITE_SENTRY_ADMIN_DSN을 Turbo build/dev 공개 입력에도 추가했다. Turbo 캐시 재사용은 없다.
- 이번에는 실제 Sentry 프로젝트 수신·Replay 녹화·profiling·브라우저 시각 QA와 전체 check/build·Expo Doctor를 실행하지 않았다. 모니터링 관련 Modern Web Guidance 검색은 두 번 수행했으나 해당 오류 수집 가이드는 없어 Sentry 공식 지침·SDK 소스를 적용했다. 실패 테스트 수정은 UI·인증 API 계약을 바꾸지 않았다.
- 사용자 승인으로 앱 코드·설정·테스트 14개 파일을 ad036eb0으로 커밋했고 format/lint/commitlint hook이 통과했다. server-policy.ts→policy.ts 이동은 Git에서 rename(84%)으로 인식됐으며 문서는 별도 커밋으로 분리한다.

## 2026-12-07 관리자 배포 연결·실제 소스맵 검증

- 사용자 승인으로 7692198a에서 DongjaJ/sentry-admin-delivery를 생성·전환했다. PR base는 DongjaJ/sentry-admin-browser이며 이번 단계는 미커밋·미푸시·PR 미생성·실제 배포 미실행이다.
- 공식 sentryTanstackStart 플러그인을 두 preset에 적용해 hidden map과 최종 Nitro 서버 map을 원본 src까지 합성한다. Cloudflare에서는 Node 시작 훅을 실행하지 않는 공식 동작을 사용하며 최종 Worker의 Node SDK·제한된 Node import 누출은 없었다. 별도 영구 배포 스크립트·의존성은 추가하지 않았다.
- Cloudflare CI와 Vercel composite에 관리자 공개 빌드 설정·admin@SHA·원본 map 업로드를 연결했다. 서버 설정은 각각 wrangler --var와 vercel deploy --env로 전달한다. 운영 수동 workflow는 이미 해당 composite에 app-id와 prd Doppler 토큰을 전달하므로 변경하지 않았다. 기존 대상·트리거·채널은 유지한다.
- Doppler yapp-plus dev/prd에 서버·브라우저용 관리자 DSN을 등록했다. 두 환경은 같은 프로젝트를 사용하고 environment로 분리한다. 프로젝트의 IP 제거와 $user.geo.** 제거 설정을 조회·적용·재조회했고 실제 값은 출력하지 않았다.
- 두 preset을 캐시 없이 새 빌드했다. CLI inject 후 Cloudflare 공개 66개·서버 73개, Vercel 공개 66개·서버 72개 JS/map 쌍의 debug ID 일치를 확인했다. node_modules는 Vercel inject/upload에서 제외했다. dev/prd의 실제 업로드 토큰으로 최종 산출물 업로드와 서버 처리가 모두 성공했다.
- 임시 API route의 실제 초기화 경로에서 예외를 발생시켰다. Node production 이벤트 c648183d14d34846b6d295daf05d43eb와 Worker development 이벤트 03d1b3abc21e43a9a20576c3140c0148이 [시험 이슈 YAPP-PLUS-ADMIN-1](https://yapp-0k.sentry.io/issues/7886201003/)에 수신됐다. release=admin@delivery-probe와 원본 monitoring-delivery-probe.ts:7·코드 문맥을 각각 확인했다. user/IP/geo의 비어 있지 않은 필드는 두 이벤트 모두 0개였다. 임시 route는 제거하고 route tree를 재생성했다. 배포 없이 로컬 Node/workerd에서 실제 수신만 검증했으며 시험 이벤트의 production 표시는 환경 매핑 시험이다.
- 두 런타임의 /login 200·없는 경로 404·외부 Origin serverFn POST 403과 Document-Policy: js-profiling을 새 실행으로 확인했다. 실제 Actions 셸을 가짜 CLI로 실행한 웹/관리자×개발/운영×성공/업로드 실패 8시나리오가 통과했다. 실패 시 deploy 미호출·map 보존, 성공 시 공개 map 삭제, 빌드 토큰 제거와 업로드 단계 토큰 전달을 검증했다. 영구 테스트 파일은 추가하지 않았다.
- VERCEL_ENV=preview에 공개 enabled=true를 주입한 새 빌드에서 map 0개와 임시 route 표식 0개를 확인했다. Node 서버도 남아 있는 활성화 값보다 Preview 제외가 우선하도록 기존 설정 테스트에 회귀 사례를 추가했다.
- 새 실행: 관리자 모니터링 31테스트, 타입 검사·lint·변경 파일 포맷, actionlint 1.7.12+shellcheck 0.11.0의 CI/운영 workflow 검사. Turbo 캐시 재사용은 없다. 전체 check/build·Expo Doctor는 이 단계에서 실행하지 않았다. 브라우저 Replay 실제 녹화·browser profiling과 Node/Worker profiling 지원 확인은 T038에 남긴다. 운영 플랫폼의 실제 배포 결과와 원격 map 접근 차단은 배포 후 확인해야 한다.
- 마지막 로컬 비활성 Node 빌드도 새 실행으로 통과했고 map 0개·임시 route 표식 0개를 확인했다. Worker Preview 산출물도 임시 표식 0개다. 최종 변경량은 base DongjaJ/sentry-admin-browser 대비 추가·삭제 합계 156줄로 800줄 제한 이하다.

## 2026-12-07 공식 연동으로 관리자 배포 단순화

- 사용자 요청으로 관리자 소스맵 처리를 공식 sentryTanstackStart 자동 업로드·삭제로 전환했다. 개발/운영의 관리자 inject·upload·find 명령과 Vercel의 DSN 조회를 제거했다. 회원 웹의 기존 CLI 업로드와 Cloudflare runtime 전달은 유지한다. 별도 실행 스크립트·의존성은 추가하지 않았다.
- apps/admin/turbo.json에서 상위 build의 공개 env·의존성·출력을 상속하고 cache=false·SENTRY_AUTH_TOKEN passThroughEnv만 지정했다. Turbo dry-run에서 cache=false·공개 env 12개·dependsOn=^build를 확인했다. 관리자는 매번 새 빌드하며 다른 앱의 캐시는 유지한다. 업로드 토큰은 SDK 빌드 플러그인에만 제공하고 캐시 키·runtime에는 넣지 않는다.
- Doppler의 기존 Vercel 연결을 재사용해 yapp-plus-admin/prd → 관리자 Production의 Dynamic sync를 생성했다. 초기 시도는 비활성화로 실패했다. 브라우저로 공개되는 기존 VITE 변수 3개를 unmasked로 지정하고 기존 값 충돌은 prefer_doppler로 처리해 재생성했다. 첫 실패 sync만 제거했으며 Vercel의 기존 변수는 삭제하지 않았다. 새 sync ea2f8de0-9df8-4794-baa7-e3e036edea05의 enabled=true·status=synced를 재조회했다. 이 config에는 업로드 토큰이 없다. 고정 DSN·활성화·환경은 sync에서, SHA별 release만 deploy --env에서 제공한다. 실제 배포는 실행하지 않았다.
- 실제 SDK 업로드의 실패 시험에서 토큰 401 오류가 발생해도 빌드 exit=0인 고정 버전 동작을 재현했다. 공식 errorHandler에 오류 재던지기를 추가한 뒤 같은 실패 시험이 exit=1로 종료됐다. 토큰 누락도 빌드 설정에서 차단한다. runtime 설정 실패는 기존처럼 수집을 비활성화하고 앱에 예외를 던지지 않는다.
- 두 preset을 Turbo 캐시 우회로 새 빌드해 플러그인의 client/server 자동 업로드가 각각 성공했다. 최종 산출물에서 공개·서버 map이 0개였다. 업로드 토큰의 산출물 포함 여부를 286개 파일에서 검사해 0건이었다. 재시도는 SDK가 안내하는 임시 map 디렉터리의 수동 업로드 또는 같은 SHA의 새 빌드·업로드로 처리하며 자동 배포 경로는 새 빌드를 사용한다.
- 같은 임시 API route에서 공식 플러그인 업로드만으로 Node production 이벤트 b1aa81b25825496ca8f411409d29d13f·Worker development 이벤트 18c03f9c799d4097aecd85904868b86b의 실제 수신을 확인했다. 두 이벤트 모두 release=admin@plugin-probe, 원본 src/routes/monitoring-delivery-probe.ts:7과 코드 문맥이 복원됐다. 비어 있지 않은 user/IP/geo 필드는 0개였다. 시험 route는 제거했다.
- 새 실행: 모니터링 31테스트·관리자 타입 검사·lint, 수정한 Actions 셸의 웹/관리자×개발/운영×성공/업로드 실패 8시나리오, actionlint·shellcheck. 웹은 CLI 업로드 실패, 관리자는 플러그인 빌드 실패 때 배포 미호출을 확인했다. 캐시 재사용은 없다. 전체 check/build·Expo Doctor·원격 실제 배포는 실행하지 않았다.
- errorHandler 수정 후 실제 토큰을 사용하는 최종 활성 Node 빌드에서도 client/server 업로드 2회가 성공했다. 최종 Node 산출물의 map과 임시 route 표식은 0개였고 Preview Worker 빌드도 map·임시 표식 0개였다.

## 2026-12-07 stacked PR 준비 검사

- 사용자 요청으로 현재 배포 코드·설정 6개 파일을 7378a053으로 커밋했다. format/lint/commitlint hook이 통과했고 문서는 별도 커밋으로 분리한다.
- 최상위 작업 트리에서 node --run check와 node --run build를 새 실행해 통과했다. lint·typecheck 각 7태스크, 테스트 5태스크 2,212개(app-bridge 132·mobile 339·ui 10·web 917·admin 814), build 3태스크가 모두 새 실행이며 Turbo 캐시 재사용은 0건이다. 아직 push·PR 생성·실제 배포는 실행하지 않았다.
- 기존 Sentry PR이 없어 준비 → 웹 오류 → 웹 관측 → 웹 배포 → 관리자 호환 버전 → SDK/어댑터 → 서버 → 브라우저 → 배포의 9개 Draft PR을 계획했다. 각각 직전 브랜치를 base로 하고 첫 PR만 main을 대상으로 한다. 모바일 구현·관리자 Replay/profiling 추가 검증이 남아 있어 이슈 #720을 자동 종료하지 않는다.
- origin/main과 첫 준비 브랜치의 git merge-tree 진단에서 pnpm-lock.yaml 충돌을 확인했다. 작업 트리의 실제 병합·rebase는 시작하지 않았으며 최신 main으로 스택을 재적용할 별도 승인을 요청했다. 승인 전에는 push하지 않는다.

## 2026-12-07 모바일 SDK·Expo/Metro 준비

- 머지된 main 3a34573a와 이전 스택의 파일 내용이 같음을 확인했다. 앞서 제안한 DongjaJ/sentry-mobile을 origin/main에서 생성·전환했고 기존 병합 브랜치 이력은 재작성하지 않았다. 작업 기준 이슈는 열린 #720이다. 체크리스트 requirements.md는 15/15 통과했고 Spec Kit 사전 검사·Sentry CLI 스킬과 공식 Expo 문서를 적용했다.
- 최신 후보 @sentry/react-native 8.38.0은 Expo 58.1.1 권장 ~8.28.1과 달라 Doctor 19/20으로 실패했다. 권장 8.28.1로 고정한 뒤 20/20을 통과했다. 기존 install.exclude는 변경하지 않았다. SDK의 JS 의존성 10.75.2와 웹·관리자 11.23.0을 강제 override하지 않았다. lockfile의 기존 Vitest optional @opentelemetry/api peer 연결 갱신도 확인했다.
- pnpm catalog에 SDK를 추가하고 공식 Expo plugin에 조직·프로젝트만 지정했다. 실제 네이티브·OTA 업로드가 사용하는 CLI 3.8.0의 설치를 정확한 버전으로 허용했으며 전이 bundler plugin의 사용하지 않는 CLI 2.58.6 설치 스크립트는 차단했다. 설치·공급망 검증이 성공했고 전체 보호는 유지했다. 초기 설치에서 미검토 2.58.6 스크립트로 실패한 뒤 이 정책을 명시했다.
- Metro 공식 기본 설정을 사용한다. 처음 CommonJS 예시는 저장소 no-require-imports lint에 걸려 지원되는 metro.config.mjs ESM으로 바꿨으며 별도 lint 예외는 추가하지 않았다. 실제 iOS Hermes export가 성공했고 map의 debug ID가 hbc bundle에 존재하며 원본 app/_layout.tsx source를 포함함을 확인했다. 업로드·게시 명령은 실행하지 않았다.
- 실제 apps/mobile/ios를 만들지 않고 .context의 격리 프로젝트에서 iOS prebuild --no-install을 실행했다. 최초에는 Firebase plist가 없어 실패했고, 가짜 fixture 파일을 공급한 뒤 성공했다. 생성된 Xcode 프로젝트에 sentry-xcode.sh·sentry-xcode-debug-files.sh가 연결됐고 sentry.properties와 pbxproj에 가짜 인증 토큰이 없었다. CocoaPods 설치·Xcode archive·서명·IPA 제출 성공을 뜻하지 않는다.
- production/dev의 공개 Expo config에서 기존 Bundle ID·버전 1.0.12·fingerprint 정책과 plugin을 확인했다. 가짜 SENTRY_AUTH_TOKEN과 EXPO_PUBLIC_SENTRY_GIT_SHA를 설정해도 public config에 나타나지 않았다. 진단 SHA·토큰을 app.config.extra 또는 plugin 옵션에 넣지 않았다.
- macOS에서 SDK 설치 전 production fingerprint dd70fb38cbc36de11560f365293efeaff93ec7a4가 설치·설정 후 5dbdd4ab7d2c9830c9174ca3cd029de7ecb700c5로 바뀌었다. 같은 설정에서 진단 SHA·토큰만 바꾼 두 snapshot은 같았고, 실제 _layout.tsx에 임시 JS 코드를 추가한 snapshot도 같았다. 임시 코드는 원문으로 복원했다. dev/production fingerprint는 서로 달랐다. Linux/macOS 동등성과 실제 IPA·OTA 수신은 아직 미검증이다.
- 새 실행: 모바일 24파일/339테스트·타입 검사·lint·변경 파일 포맷, Expo Doctor 20/20·격리 prebuild·공개 config·Metro export·fingerprint 비교. 사용자 식별·오류 정제 테스트는 실제 초기화 구현 단계에서 추가하며 이 단계는 외부 SDK 기본 동작을 재현하는 영구 테스트를 만들지 않았다.
- 현재는 SDK 설치·네이티브 설정 준비다. Sentry.init·루트 wrap·오류 분류/정제·WebView 장애·IPA/OTA 배포 입력은 아직 연결하지 않았다. 실제 Sentry 수신·Replay/profiling·새 Dev/운영 바이너리·실기기 검증도 미실행이다. T042와 T030만 완료 표시하고 나머지 모바일 수집·배포 작업은 남겼다. commit·push·PR 생성·실제 배포는 실행하지 않았다.
- 이 의존성 변경에서 node --run check·node --run build도 새 실행으로 통과했다. lint/typecheck 각 7태스크·테스트 5태스크 2,217개·빌드 3태스크 모두 새 실행이며 Turbo 캐시 재사용은 0건이다. 문서·lockfile을 포함한 이번 리뷰는 main 대비 약 590줄이다.
- 사용자 승인으로 SDK·Expo/Metro·lockfile·설치 정책 5개 파일을 5eb2349d로 커밋했다. format/lint/commitlint hook이 통과했다. 문서는 별도 커밋으로 분리하고 수집 초기화는 후속 monitoring 브랜치에서 구현한다.

## 2026-12-07 모바일 초기화·수집 연결

- SDK 준비는 5eb2349d, 문서는 8a03e290으로 나눠 커밋했고 hook이 통과했다. 사용자 승인으로 해당 지점에서 DongjaJ/sentry-mobile-monitoring을 생성·전환했다. 이번 PR base는 DongjaJ/sentry-mobile이며 현재 수집 변경은 미커밋·미푸시·PR 미생성이다.
- JS 초기화를 루트의 첫 의존성으로 연결했다. **DEV**·Expo Go·DSN 누락/잘못된 variant에서는 수집하지 않고, 기존 APP_VARIANT manifest의 dev는 development·기존 운영 manifest의 생략값은 production으로 매핑한다. SDK release/dist는 덮어쓰지 않고 variant·SHA·runtime·OTA update/embedded 태그만 연결했다.
- SDK 기본 integration에서 Console/Dedupe만 제외하고 Expo Router·마스킹된 Mobile Replay와 tracing/profiling 1.0·명시적 JS 로그를 연결했다. native HTTP breadcrumb는 JS 정제를 거치지 않아 제외하고 JS에서 정제된 breadcrumb만 native scope에 동기화한다. 자동 console 로그·본문·feedback·custom metrics는 수집하지 않는다. Native transport·압축을 교체하지 않았다.
- 생성 API interceptor는 인증 결과로 바뀌어 소비되는 5xx도 원본 Error로 보고하고 원본 오류/HTTP 결과를 유지한다. nativeSession은 userId만 동기화하고 계정 변경·로그아웃·구독 해제 시 갱신한다. SDK 실패가 초기화·WebView·세션 알림을 막지 않도록 해당 경계만 보호했다.
- WebView의 로딩·HTTP 5xx·iOS/Android 프로세스 종료 callback을 연결했다. iOS 취소(-999)·확인된 오프라인(-1009)과 일반 4xx는 제외하며 code/status는 오류 메시지에 보존한다. WebView 전체를 공식 Mask로 감싸고 웹 JS 예외·브리지 원문은 모바일로 재전송하지 않는다. 기존 브리지 계약·복구·탐색 동작은 변경하지 않았다.
- 테스트에서 span의 url.full이 식별자를 보존하는 누락을 발견해 URL 필드 식별식을 수정했고 root trace data도 같은 정책으로 정제했다. 첫 Replay 검증 실패는 init mock이 integration callback을 실행하지 않은 시험 구성 문제였다. callback을 직접 평가해 기존 integration 보존·명시적 마스킹/본문 제외 설정을 확인하도록 고쳤다.
- 새 실행: 모니터링 16테스트와 모바일 전체 26파일/355테스트·타입 검사·lint·포맷, iOS Hermes export. bundle/map debug ID가 일치하고 원본 monitoring/index.ts를 포함했다. 이 JS 구현 후 fingerprint는 SDK 준비 단계의 5dbdd4ab7d2c9830c9174ca3cd029de7ecb700c5와 같았다. Expo Doctor 20/20을 새 실행으로 확인했다. Turbo 캐시 재사용은 없다.
- Doppler yapp-plus dev/prd에 EXPO_PUBLIC_SENTRY_DSN을 등록했고 모바일 프로젝트의 scrubIPAddresses=true와 $user.geo.** 제거를 적용·재조회했다. 값·토큰은 출력하지 않았다. IPA/OTA 환경 전달·업로드 실패 차단은 아직 구현하지 않았으며 실제 Sentry native 수신·Replay 녹화·Hermes/iOS profile·native payload·iPhone UI는 미검증이다. 전체 check/build는 SDK 준비 단계에서 통과했고 이번 JS 연결에서는 재실행하지 않았다.

## 2026-12-07 모바일 IPA·OTA 소스맵 배포 연결

- 사용자 승인으로 수집 코드를 f7c8a8ac, 문서를 235a9371로 커밋했고 format/lint/commitlint hook이 통과했다. 이어 DongjaJ/sentry-mobile-delivery를 생성·전환했다. base는 DongjaJ/sentry-mobile-monitoring이며 이번 배포 연결은 미커밋·미푸시·PR 미생성이다.
- 기존 app.config.ts·eas.json·식별자·1.0.12·fingerprint 정책·채널·트리거를 유지했다. dev/prd의 DSN만 공개 template로 EAS preview/production에 전달하고 SHA는 JS 환경 변수에만 둔다. 토큰은 별도 Doppler run으로 IPA 빌드/OTA 업로드에만 전달해 EAS env:push·export·게시에서 제외한다. 새 배포 실행 스크립트나 의존성은 추가하지 않았다.
- 공식 SDK 8.28.1의 sentry-xcode-debug-files.sh는 dSYM 업로드 실패 시 error를 출력한 후 exit=0으로 끝나는 경로가 있었다. 최초 검증에서 종료 코드 보존 한 줄의 pnpm patch를 시험했으나 사용자 리뷰에 따라 제거했다. SDK 원본을 유지하며 dSYM 업로드 실패의 IPA 차단은 미검증·미완료로 남긴다. JS map 업로드는 기존 SDK의 비정상 종료 경로를 사용한다.
- OTA는 동일 공개 입력의 expo export --source-maps → 공식 SDK 업로드 → eas update --skip-bundler --input-dir dist 순서다. 고정 EAS CLI 27.4.1의 publish 소스와 Sentry CLI docs 안내로 기존 산출물 게시 경로를 확인했다. 별도 custom transport나 소스맵 생성/재작성 도구는 추가하지 않았다. Turbo를 거치지 않아 업로드가 캐시로 생략되지 않는다.
- 개발·운영 iOS Hermes export와 각 Doppler 업로드 토큰을 사용한 실제 Sentry map 업로드가 새 실행으로 성공했다. 두 bundle/map Debug ID 일치·원본 monitoring/index.ts 포함·산출물의 업로드 토큰 0건을 확인했다. 실제 API·OAuth 대신 가짜 개발 입력을 쓴 빌드/업로드 검증이며 IPA·실기기 실행을 뜻하지 않는다.
- 제거한 patch를 시험했을 때 production fingerprint는 c394ab6945bdcd07b117757c039d1c928771dee1, 개발 fixture fingerprint는 512abc35b65651b37cec2608308e7e344bafbfa1로 서로 달랐다. 이 값은 제거한 패치가 포함된 과거 시험 값이며 현재 배포 fingerprint로 사용하지 않는다. 실제 배포 fingerprint는 해당 Firebase 설정을 포함한 빌드에서 정해지며 새 Dev·운영 IPA가 필요하다.
- 실제 SDK 업로드에 잘못된 시험 토큰을 주었을 때 exit=1을 확인했다. SHA·업로드 토큰만 바꿔 다시 계산한 production fingerprint도 같았다. 실패 시험에서는 게시 명령을 실행하지 않았다.
- 실제 workflow 셸을 가짜 CLI로 실행한 회귀 검사 6개와 당시 패치한 SDK의 dSYM 종료 코드 검사 2개가 통과했다. 이후 SDK 패치와 SDK 내부 종료 코드 검사 2개는 제거했다. 두 variant의 공개 동기화에 토큰 미포함·업로드에만 토큰 전달·동일 번들 게시·채널 분리·업로드 실패/설정 누락 시 미게시를 확인했다. 초기 시험의 셸 template literal 이스케이프와 재사용 job에 steps가 없는 YAML fixture 스키마 문제를 수정했다.
- 새 실행: 모바일 27파일/363테스트·타입 검사·lint·포맷, frozen-lockfile 설치·공급망 검사, Expo Doctor 20/20, actionlint 1.7.12와 shellcheck 0.11.0. actionlint의 기존 xcode-27 label은 임시 검사 설정에 등록했으며 runner 설정은 변경하지 않았다. Turbo 캐시 재사용은 없다. 전체 check/build는 이전 SDK 준비 단계 결과를 유지하며 이번에는 재실행하지 않았다.
- 실제 Xcode archive·CocoaPods·서명·IPA 제출·OTA 게시·native 오류/Replay/profile 수신·기기 UI·원격 native payload 검증은 실행하지 않았다. 배포 후 원본 iOS 심볼 복원·OTA 격리와 운영 수신은 T031/T032/T039에 남긴다. 재시도는 같은 main SHA의 workflow 재실행이며 복구는 기존 동일 variant/runtime OTA 또는 수정 native 바이너리 절차를 따른다.

- 사용자 리뷰 후 SDK 패치 파일·patchedDependencies·패치 전용 테스트 2개를 제거하고 pnpm install로 원본 SDK를 복원했다. pnpm-workspace.yaml과 pnpm-lock.yaml은 base와 동일하다. 같은 APNS production 입력의 Expo fingerprint는 제거 전후 c394ab6945bdcd07b117757c039d1c928771dee1로 같았으며, 앞선 변경을 패치만의 fingerprint 영향으로 단정하지 않는다. SDK 추가에 따른 새 IPA 요구는 유지한다.
- 제거 후 새 실행: 배포 회귀 6테스트·변경 테스트 lint·포맷·Expo Doctor 20/20이 통과했다. Turbo 캐시 재사용은 없다. 전체 테스트·타입 검사·check/build·실제 업로드·IPA/OTA 배포는 이번 제거 수정에서 재실행하지 않았다. OTA 업로드 실패 차단은 유지하며 dSYM 실패의 IPA 차단은 T027에 미완료로 남겼다.

## 2026-12-07 모바일 스택 push 준비

- 사용자 승인으로 배포 코드·테스트·공개 template 6개 파일을 12376de2로 커밋했다. format/lint/commitlint hook이 통과했고 README·명세·검증 문서는 별도 커밋으로 분리한다. SDK 내부 patch는 없고 lockfile·workspace 설정은 base와 같다.
- push 전 node --run check와 node --run build를 새 실행해 통과했다. lint/typecheck 각 7태스크, 테스트 5태스크 2,239개(app-bridge 132·mobile 361·ui 10·web 922·admin 814), build 3태스크가 모두 새 실행이며 Turbo 캐시 재사용은 0건이다. Expo Doctor는 패치 제거 후 새 실행한 20/20 결과를 유지한다.
- 최신 origin/main은 3a34573a이며 모바일 스택은 SDK 준비(main 대비 589줄) → 수집 구현(직전 base 대비 763줄) → 배포 연결로 나눈다. 각 PR CI와 최종 main CI는 별도 확인한다. PR 생성·main 머지·IPA 빌드/제출·OTA 게시·심사 제출은 이번 commit/push 승인에 포함하지 않는다. 원격 완료 상태는 실제 push 후 대화에서 보고한다.
