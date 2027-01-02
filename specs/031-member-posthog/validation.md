# 1단계·2a 검증 결과

기준 HEAD: `48bbf662`, 확인한 origin/main: `b294e116`, 관련 이슈: [#669](https://github.com/YAPP-admin/yapp-plus-frontend/issues/669).

- 명세·계획·계약·작업 목록을 정식 반영했다. 이벤트 40개(대상 24·보류 16), 고유 이름, 우선순위 14/17/9, 작업 ID 34개와 로컬 링크를 검사했다.
- posthog-js 1.455.4·@posthog/react 1.11.3을 catalog로 설치했고 pnpm install --frozen-lockfile이 통과했다. SDK·Provider·hook import도 확인했다.
- 최초 설치는 core-js postinstall 정책으로 실패했다. 후원 안내 스크립트임을 확인하고 core-js@3.51.0만 실행 차단해 해결했다. 공급망 보호는 유지한다.
- pnpm이 기존 Expo optional peer snapshot·일부 전이 의존성을 재해석했다. 생성 lockfile을 직접 편집하지 않았으며 모바일 선언 버전은 그대로다.
- check: 통과. format 검사와 lint 7개·typecheck 7개·test 5개 모두 신규 실행이며 테스트 1,975개가 통과했다. Turbo 캐시 재사용은 없다.
- build: 3개 모두 신규 실행 통과. expo:doctor: 신규 실행 20/20 통과.
- 제품 행동 테스트 추가는 의존성 준비에 해당하지 않는다. SDK 초기화·전송·녹화·native SDK는 아직 연결하지 않았다.
- PostHog 실제 수신·마스킹·iOS 크래시·소스맵·배포는 미실행이며 후속 단계에서 검증한다.
- 이슈 생성 이후 commit·push·PR·배포·브랜치 변경은 하지 않았다. 다음은 2b 설정·마스킹·Provider 연결이다.

## 2b: 웹 설정·마스킹·Provider

기준 HEAD 및 후속 PR 예정 base: `7f39bfad` (`origin/DongjaJ/posthog`, #670). 확인한 origin/main은 `b294e116`이다. #670은 아직 열려 있어 이번 변경을 별도 리뷰 단위로 준비했다.

- T005–T008·T025 구현: 환경 검증, 단일 초기화와 Provider, URL·입력·속성 마스킹, 모든 이미지 차단, 고정 하단 메뉴 허용 목록을 연결했다.
- Provider effect 대신 렌더 진입점에서 초기화해 초기 화면보다 늦게 설정되지 않도록 했다. 설정 누락·테스트·모킹에서는 초기화하지 않으며 SDK 초기화/저장소 오류는 제품 실행에 전파하지 않는다.
- 최초 typecheck에서 녹화 URL 콜백의 필수 성능 필드 누락을 수정했다. 최초 lint의 조건문 중괄호·mock 타입 오류도 수정했다.
- 설정·마스킹·초기화와 기존 Provider/탭 대상 테스트 5개 파일, 43개 테스트를 신규 실행해 통과했다.
- build: 앱 3개 신규 실행 통과, 캐시 재사용 없음. 모바일 설정·의존성은 변경하지 않아 이번 단계 expo:doctor는 미실행이다.
- PostHog 프로젝트/키 설정, 실제 payload·녹화 마스킹, 브라우저/iOS WebView 화면 재현 검증은 미실행이다. 속성·인라인 스타일 제거로 녹화 재현이 제한될 수 있어 실제 확인이 필요하다. T026은 미완료이며 운영 수집은 켜지 않았다.
- 사용자 식별·앱 생명주기(T009–T012), 도메인 이벤트와 native SDK는 다음 리뷰 단위다. 이번 단계의 commit·push·PR·배포·브랜치 변경은 하지 않았다.

- check: format 검사 통과. lint 7개·typecheck 7개 중 각각 웹 1개 신규 실행/6개 캐시, test 5개 중 웹 1개 신규 실행(87파일·773테스트)/4개 캐시(1,231테스트)로 통과했다.

## 2026-12-03: 최신 main·운영 WebView 전용 정책

- 사용자 승인에 따라 미커밋 2b 변경을 stash로 보존하고 origin/main `0a1a23e2`를 현재 브랜치에 병합했다. 병합 commit은 `04aaa726`이며 브랜치 이름과 기존 이력은 유지했다.
- stash 적용 시 turbo.json 충돌은 main의 API·지도·빌드 입력과 PostHog 입력을 모두 보존해 해결했다. 복구용 stash는 남겨두었다.
- 이전 개발 프로젝트 허용 정책을 폐기했다. 운영 Vercel 빌드·운영 API·기존 YAPPPlusWebView 식별자가 모두 필요하다. Dev 앱은 분리된 개발 웹을 사용하며 일반 브라우저·로컬·Preview·모킹에서는 초기화하지 않는다.
- 환경은 기존 Doppler prd 설정을 사용한다. VITE_POSTHOG_ENVIRONMENT는 제거했고 공개 키·host·enabled만 추가한다. native 후속 계획은 운영 iOS만 수집하고 최신 fingerprint runtime·운영 OTA 정책을 유지한다.
- 설정·마스킹·SDK 초기화 테스트 34개, 웹 타입 검사·빌드, 변경 코드 lint를 신규 실행해 통과했다. Expo Doctor도 신규 실행 20/20 통과했다. 빌드에는 500 kB 초과 청크 경고가 남는다.
- 전체 check·전체 앱 build는 이번에 반복하지 않았다. 최신 저장소 정책에 따라 관련 검증을 실행했으며 전체 게이트는 CI에서 확인한다. 실제 PostHog 수신·WebView 녹화는 아직 검증하지 않았다.
- main 병합만 commit되었고 정책 수정·2b 구현은 미커밋이다. push·원격 PR 갱신·운영 설정 변경은 하지 않았다.

## PR 분리 준비

- 기존 PR의 정책 수정은 `1e726885`에 기록했다. 후속 브랜치는 `DongjaJ/posthog-web-foundation`이며 실제 base는 `DongjaJ/posthog`다.
- 과거 CI 실패를 조사한 뒤 전체 check를 신규 실행했다. lint 7개·typecheck 7개·test 5개 모두 캐시 없이 통과했고 테스트는 2,185개다. 과거 인증 화면 테스트 실패는 재현되지 않았다.
- 모바일 CI는 core-js@3.51.0의 실행 차단 설정을 네이티브 보조 digest 변경으로 판단한다. 최신 base 비교에서도 해당 항목만 제거하면 설정 비교 결과가 같음을 확인했다. 차단 정책을 풀거나 앱 버전을 임의로 올리지 않았으며 별도 정책 수정 여부를 확인 중이다.
- 이 CI 원인이 해결되기 전에는 push·원격 PR 갱신을 보류한다. 실제 수신·녹화와 전체 build는 이번 전체 check에 포함되지 않는다.

## 모니터링 테스트 제외 리뷰

사용자 요청에 따라 analytics.test.ts, config.test.ts, privacy.test.ts를 제거했다. 기존 제품 테스트와 수집 로직은 변경하지 않았다. 위 실행 횟수는 삭제 전 기록이다. 삭제 후에는 문서 포맷과 diff를 확인했으며 테스트를 재실행하지 않았다. 실제 PostHog 수신·WebView 마스킹 확인은 여전히 미실행이다.

## 고정 UI 공개 확대 (2안)

고정 UI 문구, 앱 기본 이미지, 검토한 SVG·상태·인라인 스타일 속성을 허용했다. 로그인·하단 메뉴·출석 코드 열기·사전보고 제출/이전 클릭은 ui_action 고정 값으로 구분한다. 입력·사용자 콘텐츠·업로드·외부 이미지와 URL query/hash 차단은 유지한다. 모니터링 전용 테스트는 추가하지 않으며 실제 녹화 화면·수신 payload 확인은 아직 미실행이다.

이번 변경 검증: 웹 typecheck·변경 파일 lint·포맷과 기존 로그인/탭 테스트 23개를 신규 실행해 통과했다. 전용 테스트는 추가하지 않았고 전체 check·build 및 실제 녹화 확인은 실행하지 않았다.

## 회원 식별 연결 — T009

- 선행 #670은 5e8206cb, 기반 #721은 d3b6c5d0까지 최신 main 동기화·푸시를 완료했다. #721의 원격 diff는 추가 481줄·삭제 25줄이다.
- 인증 cache의 성공 갱신에 동기적으로 연결한다. SIGNED_IN·REVIEW_REQUIRED의 내부 userId만 문자열로 식별하고 이름·토큰·sessionId는 전달하지 않는다. 같은 회원의 토큰 갱신에서는 identify를 반복하지 않는다.
- 이전 식별 회원과 달라지면 reset(true) 후 식별한다. 로그아웃·탈퇴·가입 전 익명 상태·확정된 재인증 요구에서도 이전 회원 식별을 지운다. 일시 오류·취소는 유지한다. SDK 오류 시 수집을 중단하고 인증 결과는 보존한다.
- 웹 타입 검사와 변경 코드의 포맷·린트를 새로 실행해 통과했다. 기존 인증 session·operations·session-queries·mutations 4개 파일 42개 테스트를 새로 실행해 통과했다. 모니터링 전용 테스트는 추가하지 않았다.
- 푸시 hook 타입 검사: 선행 브랜치 7개 중 4개 신규 실행·3개 캐시, 기반 브랜치 7개 중 웹 1개 신규 실행·6개 캐시 모두 통과했다.
- 실환경 식별·계정 전환 수신과 앱 최초 복구 전 자동 수집의 귀속은 아직 확인하지 않았다. 전체 check·build는 이번 로컬 구현에서 실행하지 않았다. 운영 활성화는 T026 확인 전까지 보류한다.
- T010–T011 네이티브 생명주기와 커스텀 행동 이벤트는 이번 구현에 포함하지 않는다. 롤백은 VITE_POSTHOG_ENABLED=false로 수집을 중단하며 인증 cache 정책은 변경하지 않는다.

## 앱 전면 상태 연결 — T010–T011

- 회원 식별 구현을 44c52eb9로 커밋했다. 이후 생명주기 구현은 아직 로컬 변경이다.
- AppBridgeState에 선택적 appLifecycleState를 추가하고 AppState 초기값·변화를 전달한다. 웹은 enum 검증 후 document.visibilityState와 합성하며 inactive/background이면 전면으로 취급하지 않는다. 필드 생략·unknown·잘못된 값은 visibility로 대체한다.
- 세션 Provider 안에서 브리지 저장소를 구독하고 visibility listener와 native AppState listener를 해제한다. 분석용 useScreenForeground는 기존 화면 활성 상태와 합성하되 제품의 조회 갱신 정책은 바꾸지 않는다. 홈 노출·읽기 시간 이벤트는 후속 단계다.
- 전체 타입 검사 최종 7개 통과: 웹·모바일 2개 신규 실행, 5개 캐시. 브리지 타입은 앞선 실행에서 신규 통과했다. 변경 코드 포맷·린트 통과. 기존 브리지 테스트 132개, 모바일 알림 브리지 2개, 웹 인증·탭·탐색 81개를 새로 실행해 통과했다.
- 모바일 알림 테스트는 AppState import로 React Native Flow 파싱이 실패하여 기존 테스트의 OS mock만 보완했다. 새 모니터링 테스트는 추가하지 않았다.
- 실기기 전면 전환·구형 앱 hydration fallback 검증과 PostHog 수신 검증은 미실행이다. 앱 설정·의존성 변경이 없어 expo:doctor는 실행하지 않았다. 전체 check·build는 CI 대상이다.
- 복구 시 이전 웹 배포와 호환 OTA로 되돌릴 수 있다. 필드는 선택적이며 구형 웹은 무시하고 구형 앱에서는 웹 visibility를 사용한다.

## 인증 이벤트 — T013–T015

- 기반 생명주기 구현은 b676cadf로 커밋했다. 사용자 승인으로 DongjaJ/posthog-auth-events 브랜치를 만들었으며 다음 PR의 base는 DongjaJ/posthog-web-foundation이다. 이번 인증 이벤트 변경은 아직 미커밋·미푸시다.
- 인증 슬라이스에 이벤트별 속성 계약과 QueryClient별 전송 콜백을 두고 app Provider에서 운영 WebView 초기화 여부를 확인하여 SDK로 전달한다. 하위 슬라이스는 SDK나 app 내부 모듈에 의존하지 않는다.
- 직접 인증의 유효한 SIGNED_IN/REVIEW_REQUIRED/SIGNUP_REQUIRED만 login_completed로 기록한다. 토큰 갱신·세션 복원에는 연결하지 않는다. 가입 마지막 단계 성공은 phone 완료, 이번 요청의 PENDING 결과는 signup_requested다. 이름 단계는 검증 후 다음 단계 이동 handler에서 기록한다.
- 로그인 실패 안내와 문의 링크, 설정의 로그아웃 확인 handler에 이벤트를 연결했다. 탈퇴는 현재 요청의 WITHDRAWN 결과에 한해 식별 reset 전에 기록한다. 가입일을 알 수 없으므로 days_since_signup은 생략한다.
- 오류 원문·이름·전화번호·토큰은 전달하지 않는다. source_screen은 login/login_error, error_type은 unavailable/error/unknown으로 제한한다. 승인 대기 화면에는 문의 링크가 없어 새 기능을 만들지 않았다.
- 기존 인증·로그인·가입·설정·로그인 오류 화면 테스트 6개 파일 58개를 새로 실행해 통과했다. 새로운 모니터링 테스트는 추가하지 않았고 기존 화면 mock의 새 hook만 보완했다. 변경 파일 포맷·린트와 웹 타입 검사를 새로 실행해 통과했다.
- 실환경 7종 수신·회원 귀속·중복 제외 검증(T019), 전체 check·build는 미실행이다. 운영 수집은 개인정보·귀속 검증 전 활성화하지 않는다. 문제 발생 시 VITE_POSTHOG_ENABLED=false로 수집을 중단할 수 있다.

## 정산 이벤트 계획 갱신

현재 코드에서 정산 8개에 대응하는 화면과 생성·수정·송금 API를 확인해 대상 32개·보류 8개로 갱신했다. 구현은 T035–T038로 분리하며 아직 이벤트를 연결하거나 PostHog에 전송하지 않았다. 기존 체크리스트의 24개/16개 표시는 초기 범위 검토의 과거 기록이며 확장 범위의 검토 완료를 뜻하지 않는다.

- 사용자 리뷰에 따라 오류 분류를 getLoginFailureType, 인증 결과 이벤트 변환을 getCompletedAuthEvents로 분리했다. handler에는 전송 의도만 남기고 변환 함수는 SDK 부수 효과를 갖지 않는다. 변경 파일 타입·린트·포맷 통과, 기존 6개 파일 58개 테스트 재실행 통과 후 최종 분기 정리의 관련 로그인·mutation 테스트를 다시 확인했다.

## 코드 출석 이벤트 — T016

- 사용자 승인으로 DongjaJ/posthog-attendance-events를 a960ba84에서 생성했다. 다음 PR base는 DongjaJ/posthog-auth-events이며 현재 변경은 미커밋·미푸시다.
- 인증 이벤트와 출석 이벤트가 실제로 함께 사용하는 QueryClient별 전송 주입만 shared/lib/analytics/capture.ts로 이동했다. 인증의 허용 이벤트·분류 함수는 인증 슬라이스에 유지한다.
- 코드 시트 콘텐츠가 조회에 성공하고 전면 활성 상태일 때 attendance_code_opened를 열린 시트당 1회 기록한다. 재조회·전면 복귀로 같은 시트를 중복 기록하지 않는다. 화면 노출 동기화이며 로그인·제출 같은 사용자 행동 이벤트는 handler/mutation에 유지한다.
- 위치 검사 통과 뒤 출석 mutation을 시작할 때 attempt_count를 증가시키고 요청 문맥에 시각·회원·세션을 고정한다. verified=true는 성공, verified=false 또는 명시적 HTTP 오류 응답은 실패로 기록한다. 응답 없는 네트워크 실패·해석 불가능한 응답을 실패로 추정하지 않는다. 계정이 바뀌거나 인증이 해제된 이전 응답은 기록하지 않는다.
- 제출 문맥에 분석 속성을 함께 저장하도록 내부 구조를 변경했다. 완료 화면은 숫자 형태의 이전 문맥과 새 sessionId 문맥 모두 읽어 기존 복구 의미를 유지한다. 출석 코드·좌표·오류 원문은 분석 속성에 포함하지 않는다.
- 웹 타입 검사·변경 파일 포맷·린트 통과. 기존 출석 입력·인증 mutation·로그인 3개 파일 60개 테스트를 새로 실행해 통과했다. 새 테스트는 추가하지 않았다.
- PostHog 실환경 수신·시도 횟수·마스킹 검증은 미실행이다. 전체 check/build는 CI 대상이며 모바일 설정·의존성 변경은 없다. 문제 시 VITE_POSTHOG_ENABLED=false로 수집을 중단한다.
- 이번 리뷰 단위는 T016이다. T017 사전보고·T018 팀 인증은 다음 단위로 남긴다.

## 전면 상태 추적 방식 변경

- 사용자 리뷰에 따라 AppForegroundProvider·AppForegroundContext·분석용 useSyncExternalStore를 제거했다. useCodeAttendance 안의 분석용 useEffect도 제거했다.
- observeAppForeground는 네이티브 브리지와 visibilitychange를 직접 구독하며 값이 바뀌면 분석 callback에만 알린다. React 상태를 저장하지 않아 전면 변화 추적 때문에 렌더를 요청하지 않는다.
- useAttendanceCodeExposure가 준비된 폼의 callback ref에서 구독을 시작하고 React 19 ref 정리 함수에서 해제한다. 기존 화면 활성 Context는 읽기만 하며 새 분석 상태를 추가하지 않는다. 재연결·재조회 시 recorded ref로 같은 시트의 중복을 막고 명시적인 닫기 때 초기화한다.
- 타입·포맷·린트와 기존 출석·탭·Stackflow 테스트 3개 파일 109개 신규 실행 통과. 새 테스트는 추가하지 않았다. 실환경 노출 수신과 구형 브리지 검증은 여전히 미실행이다. 이전 T010–T011 Provider 구현 기록은 변경 전 이력이다.

## 사전보고 이벤트 — T017

- 직전 코드 출석 구현 a08b35db와 문서 870dd023를 분리 커밋했다. 이번 사전보고 변경은 아직 미커밋·미푸시다.
- 홈 클릭에 attendance_report_started, 생성·수정 API 성공에 attendance_report_submitted, 준비된 시트의 명시적 닫기에 attendance_report_abandoned를 연결했다. 이벤트 속성 변환은 attendance-report-analytics.ts의 이름 있는 함수로 분리했다.
- report_types는 LATE/EARLY_LEAVE/ABSENT 순서로 중복 없이 전달한다. reason_length는 원문 코드포인트 수이며 원문·보고 ID는 전송하지 않는다. 날짜 차이는 한국 달력 날짜 기준이다. 홈에서 알 수 없는 수정 여부는 생략하고 제출·이탈에는 실제 초기 보고 ID의 유무를 사용한다.
- 제출 속성·회원은 요청 문맥에 고정하며 계정 변경 뒤 도착한 성공 응답은 기록하지 않는다. 폼 소유 컴포넌트의 시트 닫기 handler에서 직접 이탈을 기록하며 새로운 분석용 useEffect·React 상태를 추가하지 않았다. 기존 제출 중 닫기 차단은 유지한다.
- 웹 타입 검사·변경 파일 포맷·린트 통과. 기존 사전보고 모델·시트·홈 3개 파일 96개 테스트를 새로 실행해 통과했다. 모니터링 전용 테스트는 추가하지 않았으며 기존 모델 테스트의 인증 key mock만 보완했다. 실제 PostHog 수신·명시적 닫기·마스킹 확인은 미실행이다. 전체 check/build는 CI 대상이다.
- 운영 수집은 실환경 확인 전 활성화하지 않는다. 문제 발생 시 VITE_POSTHOG_ENABLED=false로 중단한다. 다음 단위는 T018 팀 인증이다.

- 사전보고 리뷰 반영: submitted/abandoned boolean ref와 추가한 useCallback을 제거했다. 제출 상태는 기존 mutation의 isPending/isSuccess를 사용한다. 완료 경로는 onComplete를 호출하고, 사용자 닫기 경로는 onOpenChange에서 현재 폼 값으로 이탈 여부를 판단한다. 이벤트 여부를 별도 상태로 중복 관리하지 않는다.

- 후속 구조 리뷰: 폼 소유 컴포넌트가 ReportSheetShell과 onOpenChange도 직접 소유하도록 옮겼다. onDismiss ref·registerDismiss·등록용 callback ref와 제출 상태 전달용 state/effect를 제거했다. 준비 전 로딩·오류·제한 안내는 각각 시트 shell을 제공한다. DOM ref는 입력 검증 실패 시 포커스 이동 용도로만 유지한다.

### T018 팀 인증 이벤트

- 안내의 앨범·촬영 버튼에 team_cert_started, 검증된 서버 접수 성공에 team_cert_submitted, 사진 준비·제출 실패 안내에 team_cert_upload_failed를 연결했다.
- 제출 직전 허용 속성을 고정한다. 사진·URL·파일명·회원 명단·오류 원문은 제외하고, 조회되지 않은 팀·시각·이전 사진 정보는 생략한다. 파일 크기는 제출 실패에서만 전송한다.
- 기존 mutation의 호출별 콜백·AbortSignal·화면 수명을 사용한다. 분석용 useEffect·state·ref·useCallback과 모니터링 전용 테스트는 추가하지 않았다.
- 기존 사진 선택·팀 제출 모델·업로드 화면·Stackflow 탐색 4개 파일의 테스트 84개를 새로 실행해 통과했다. Turbo 캐시는 사용하지 않았다. 웹 타입 검사·변경 코드 포맷·린트·diff 공백 검사도 통과했다.
- 실제 운영 PostHog 수신·WebView 수동 동작·마스킹 확인은 미실행이다. 전체 check/build는 CI 대상이다. T019의 실환경 증거는 아직 완료하지 않았다.
- 수집 문제 시 VITE_POSTHOG_ENABLED=false로 중단한다. 최신 main의 사진 제출 버튼 로딩·세션 없는 출결 보고 카드 수정 2건은 이번 브랜치에 병합하지 않았다.

### T020 공지 상세 이벤트

- 준비된 상세의 최초 전면 노출·확인 클릭·본문 및 제출 링크 클릭을 연결했다. 전면 시간은 단조 증가 시계로 누적하며 본문 아래 확인 영역의 IntersectionObserver 노출을 사용한다.
- DOM callback ref와 기존 전면 구독을 사용한다. 분석용 useEffect·React state를 추가하지 않았으며, 시간 구간의 불필요한 재연결을 막는 callback에만 useCallback을 사용한다. 누적값은 렌더링에 사용하지 않는 ref에 보관한다.
- 기존 상세·Markdown·상세 query 3개 파일의 테스트 21개를 새로 실행해 통과했다. Turbo 캐시는 사용하지 않았다. 모니터링 전용 테스트는 추가하지 않았다.
- 실제 운영 PostHog 수신·WebView 전면 전환·스크롤 노출·마스킹은 미실행이다. T019·T024·T026의 실환경 증거는 남아 있으며 운영 수집은 해당 확인 전 활성화하지 않는다.

### T021 홈 노출 이벤트

- 현재 주 조회가 준비된 홈에서 최초 노출·화면 복귀·앱 전면 복귀를 연결했다. 동일 활성 구간의 조회 갱신은 추가 기록하지 않는다. 숨겨진 홈은 구독을 해제한다.
- session_state는 attendanceStatus 또는 NO_SESSION, session_type은 실제 유형, days_to_session은 행동 시점의 한국 달력 날짜 차이다. 세션 없음·해석 불가 속성은 생략한다.
- 사용자 리뷰에 따라 useEffect에서 활성 상태별 전면 구독·해제를 관리하고 useEffectEvent로 최신 세션을 읽는다. DOM callback ref·useCallback을 제거했으며 분석용 state·타이머는 추가하지 않았다. hasRecordedCurrentExposure ref는 동일 활성 구간의 중복 수집을 막으며 렌더링에는 사용하지 않는다.
- 기존 홈 화면·Stackflow 탐색 2개 파일의 테스트 133개를 새로 실행해 통과했다. Turbo 캐시는 사용하지 않았다. 웹 타입 검사·변경 코드 린트·포맷·diff 공백 검사도 통과했다. 모니터링 전용 테스트는 추가하지 않았다.
- 실제 운영 PostHog 수신·WebView 전면 전환은 미실행이며 T024·T026에 남긴다. 전체 check/build는 CI 대상이다. 다음 구현 단위는 T022 알림 경로다.

### T022 알림 열기 이벤트

- 클릭 가능한 공지 알림 링크에서 notification_opened를 channel=in_app과 실제 알림 ID·종류로 기록한다. 비활성 알림에 새 동작은 추가하지 않았다. 발송 시각이 날짜만 있으므로 minutes_since_sent는 생략한다.
- 푸시는 인증·탐색 준비 후 기존 navigatedEventId와 다른 요청일 때 channel=push로 기록한다. 목적 화면이 이미 열린 경우도 포함하며 이동 완료·ack 실패 재시도·재렌더의 같은 eventId는 중복 기록하지 않는다. 새 ref·state·구독은 추가하지 않았다.
- eventId·푸시 알림 ID 추정값·목적지·본문은 전송하지 않는다. 현재 브리지에 실제 알림 ID·종류가 없어 푸시의 해당 속성은 생략한다. 프로세스·WebView 재마운트를 넘는 exactly-once 보장은 추가하지 않았다.
- 기존 알림 목록·푸시 탐색 2개 파일의 테스트 15개를 새로 실행해 통과했다. Turbo 캐시는 사용하지 않았다. 웹 타입 검사·변경 코드 포맷·린트·diff 공백 검사도 통과했다. 모니터링 전용 테스트는 추가하지 않았다.
- 실제 운영 PostHog 수신·실기기 푸시·마스킹 확인은 미실행이며 T024·T026에 남긴다. 전체 check/build는 CI 대상이다. 다음 구현 단위는 T023 기타 조회 이벤트다.

### T023 기타 조회 이벤트

- 회식 상세 dining_viewed, 출석 내역의 점수 조회 완료 시 my_attendance_viewed, 일정의 정상 조회 완료 시 schedule_tab_viewed, 실제 출석 규칙 Dialog 열기 시 attendance_rules_viewed를 연결했다.
- 세 화면의 실제 소비자가 있어 useScreenExposure를 shared에 추가했다. useEffect로 활성·전면 구독을 관리하고 useEffectEvent로 최신 허용 속성을 읽는다. 동일 구간의 재조회는 ref로 중복 제외하며 React state·분석용 타이머는 추가하지 않았다.
- 출석 내역의 점수·경고 조회는 기존 별도 오류 경계를 유지한다. 해당 조회가 available일 때만 점수·결석 수·기존 10회 경고 판정을 기록하며 목록 조회와 추가 요청으로 결합하지 않는다. 회식 source는 확인되지 않아 생략한다.
- 기존 회식 상세·출석 내역·일정·마이페이지 4개 파일의 테스트 55개를 새로 실행해 통과했다. Turbo 캐시는 사용하지 않았다. 웹 타입 검사·변경 코드 포맷·린트·diff 공백 검사도 통과했다. 모니터링 전용 테스트는 추가하지 않았다.
- 실제 WebView 노출·PostHog 수신·마스킹은 미실행이며 T024·T026에 남긴다. 전체 check/build는 CI 대상이다. 다음 구현 단위는 정산 확장 T035이며 실환경 검증은 완료로 표시하지 않는다.

- T023 구조 리뷰 반영: 홈도 공용 useScreenExposure를 사용하도록 전환해 전면 구독·중복 방지 로직을 제거했다. 홈에는 이벤트 속성 계산만 남겼으며 생성 함수를 전달해 날짜 차이는 실제 노출 시점에 계산한다. 기존 회식·출석 내역·일정의 이벤트 객체 입력도 유지한다. 공지·출석 코드는 별도 수명 정책을 유지한다.
- 공통화 후 기존 홈·회식 상세·출석 내역·일정 4개 파일의 테스트 103개를 새로 실행해 통과했다. Turbo 캐시는 사용하지 않았다. 웹 타입 검사·변경 코드 린트·포맷·diff 공백 검사도 통과했다. 실환경 수신 검증은 계속 미실행이다.

### T035 정산 화면 노출

- 생성 폼의 후보·프로필 조회 준비 후 settlement_create_started, 회식별 송금 화면 준비 후 settlement_list_viewed, 서버 집계 준비 후 settlement_status_viewed를 공용 useScreenExposure에 연결했다.
- 기존 전체 정산 건수·실제 진입 경로는 확인할 수 없어 생략한다. 보낼 금액의 전체 페이지·상세 조회가 확보됐을 때만 해당 회식의 미송금 합계를 전송한다. paid_ratio는 서버 paidCount/debtorCount이며 0 분모는 생략한다.
- 기존 송금 화면·현황 화면·제출 모델 3개 파일 테스트 21개를 새로 실행해 통과했다. Turbo 캐시는 사용하지 않았다. 웹 타입 검사·변경 코드 포맷·린트·diff 공백 검사도 통과했다. 모니터링 전용 테스트는 추가하지 않았다.
- 실제 WebView 생성 단계·전면 복귀·PostHog 수신·마스킹 확인은 미실행이며 T038·T026에 남긴다. 전체 check/build는 CI 대상이다. 다음 구현 단위는 생성·수정 성공 T036이다.

### T036 정산 저장 성공

- 생성·수정 성공 응답의 ID를 보존하고 요청 취소 확인 후 저장 이벤트를 기록한다. 생성은 정산자 포함 인원·실제 청구액·기본 계산 대비 수정 여부·증빙 수를 전달한다. 최초 명단 비교 기준은 없어 추가/제외 수를 생략한다.
- 수정은 편집 시작 시 고정된 원본과 실제 전송 내용을 비교한다. 계좌·이름·명단·사진 원문 대신 고정된 변경 필드명만 전송한다. 순서만 바뀐 명단·증빙은 변경으로 세지 않는다. 후속 재조회는 성공 이벤트를 추가하지 않는다.
- 기존 제출 모델·수정 화면 2개 파일의 테스트 14개를 새로 실행해 통과했다. Turbo 캐시는 사용하지 않았다. 웹 타입 검사·변경 코드 포맷·린트·diff 공백 검사도 통과했다. 모니터링 전용 테스트는 추가하지 않았다.
- 실제 WebView 생성·수정 흐름·PostHog 수신·마스킹은 미실행이며 T038·T026에 남긴다. 전체 check/build는 CI 대상이다. 다음 구현 단위는 송금 관련 T037이다.

### T037 송금·되돌리기·계좌 복사

- DongjaJ/posthog-payment-events를 선행 브랜치의 ea4203e3에서 분리했다. 정산 카드의 기존 handler·호출별 성공 콜백에 송금 성공·최종 되돌리기 클릭·계좌 복사 클릭을 연결했다.
- 송금 성공은 서버 createdAt이 있을 때만 생성 후 경과 시간을 전달하며, 되돌리기의 과거 완료 시각은 추정하지 않는다. 이벤트에는 정산 ID·확보된 시간 차이만 포함한다. 계좌·예금주·사진·클립보드 원문은 전달하지 않는다.
- 기존 송금 화면 테스트 7개를 새로 실행해 통과했다. Turbo 캐시는 사용하지 않았다. 웹 타입 검사·변경 코드 포맷·린트·diff 공백 검사도 통과했다. 모니터링 전용 테스트는 추가하지 않았다.
- 실제 WebView 송금·복사·이탈 및 계정 전환·PostHog 수신·마스킹은 미실행이며 T038·T026에 남긴다. 전체 check/build는 CI 대상이다. 정산 8종 구현은 연결됐으나 실환경 증거는 아직 완료하지 않았다.

### T027 iOS SDK 의존성 준비

- DongjaJ/posthog-ios-foundation을 선행 f752f43a에서 분리했다. PostHog 공식 instrument-error-tracking 스킬·React Native 참조를 읽고 RN SDK 5.0.2·native plugin 3.0.0을 apps/mobile에 설치했다.
- 기존 Expo file-system·updates 등을 재사용하고 Expo SDK 58 bundledNativeModules에 맞는 application 58.1.2·device 58.0.5·localization 58.0.5만 추가했다. catalog와 lockfile을 정확한 버전으로 고정했으며 공급망 보호·설치 스크립트 허용 정책은 변경하지 않았다.
- 실제 native 의존성 변경이므로 운영 앱 버전을 1.0.11에서 1.0.12로 올렸다. fingerprint runtime 정책을 유지한다. SDK import·초기화·PostHog 환경 값·Expo PostHog config plugin·Metro·배포 업로드는 이번 단계에서 연결하지 않았다.
- node --run expo:doctor 20/20 검사, 모바일 tsc --noEmit, 기존 delivery-policy 테스트 14개를 새로 실행해 통과했다. Turbo 캐시는 사용하지 않았다. 변경 코드 포맷·린트·diff 공백 검사도 통과했다. 모니터링 전용 테스트는 추가하지 않았다.
- 기존 native-snapshot 검사기로 iOS 지문·nativeBuildDigest 생성을 실행했다. 앱 버전 1.0.12, fingerprint 557236b89461a861d95769212baca546913e8338을 확인했으며 상세 결과는 로컬 .context/posthog-ios-native.json에 보관했다. 실제 native build 성공을 의미하지 않는다.
- CocoaPods/SPM 해석·IPA 빌드·JS/native 오류 수신·소스맵/dSYM 업로드·OTA 호환 검증은 미실행이다. 전체 check/build는 CI 대상이다. 다음 리뷰 단위는 T028 운영 iOS 오류 초기화·식별이다.
- 이 단계의 되돌리기는 의존성·버전 변경을 제외하고 선행 정상 소스에서 새 바이너리를 만드는 방식이다. 신규 native 모듈 사용 코드를 기존 1.0.11 runtime에 OTA로 배포하지 않는다. 실제 배포·빌드·수집 활성화는 실행하지 않았다.

### T039 같은 릴리스의 Expo 모듈 업데이트

- 사용자 추가 요청으로 Expo SDK 58 호환 패치를 같은 운영 바이너리에 포함한다. 2026-12-07 사용자 답변으로 다른 세션과 함께 배포할 버전을 1.0.12로 확정했다. 다른 활성 worktree에서 다음 릴리스 버전 변경은 확인하지 못했다. 해당 세션 파일은 수정하지 않았다.
- file-system 58.0.15→58.0.16, location 58.0.23→58.0.24, router 58.0.33→58.0.34, doctor 1.20.4→1.21.9를 적용했다. 새 모듈 3개는 Expo 검사에서 제외하지 않도록 기존 제외 항목을 제거했다. Expo 본체 58.1.0은 이번 단계에서 유지한다.
- expo 58.1.1까지 한 번에 적용한 결과 전체 diff가 1,060줄 이상으로 PR 제한을 넘었다. .context/expo-upgrade-split에서 단계별 manifest·lockfile을 따로 해석해 분리 가능성을 확인했다. 임시 전체 적용을 현재 단계로 정리했으며 추가 CLI/Metro/Babel preset 업데이트(T040), Expo 본체/runtime(T041)는 아직 적용 완료하지 않았다.
- Expo 공식 upgrade 안내의 설치 후 호환성 검사 순서를 적용했다. 기존 공급망 보호와 release age 정책을 유지했으며 새 예외는 추가하지 않았다.
- 업데이트 후 doctor 20/20, expo install --check(남은 기존 제외 항목 5개는 검사하지 않음), 모바일 타입 검사와 기존 모바일 테스트 24개 파일·339개를 새로 실행해 통과했다. Turbo 캐시는 사용하지 않았다. 변경 코드 포맷·린트·diff 공백 검사도 통과했다.
- iOS fingerprint는 69babd73db4adcc831650aef85ea97153f94bd8d로 다시 계산했다. 앱 버전은 1.0.12이며 로컬 결과는 .context/posthog-ios-native.json에 보관한다. 실제 IPA·CocoaPods/SPM·인증·위치·사진·라우터 실기기 흐름과 최종 통합 바이너리는 미검증이다.

### T040 Expo 빌드 도구·기존 예외 패키지 업데이트

- 선행 iOS 준비 코드를 fcbff165, 문서를 82918b22로 나누어 커밋한 뒤 승인된 DongjaJ/expo-58-tooling을 생성했다. 현재 base는 DongjaJ/posthog-ios-foundation이다.
- Expo CLI·Metro config·Babel preset과 허용 범위의 전이 도구를 갱신했다. 사용자 요청으로 minimumReleaseAgeExclude의 모든 55개 패키지·110개 버전을 확인하고 불필요한 예외 목록을 제거했다. 출시 대기 시간이나 설치 스크립트 보호를 비활성화하지 않았다.
- 공급망 검증은 예외 제거 직후 lockfile 1,504개 항목을 새로 검사해 통과했다. 추가 구버전 정리 후 frozen-lockfile 설치도 통과했다. 최종 doctor 20/20, 모바일 타입 검사, 기존 모바일 테스트 24개 파일·339개를 새로 실행해 통과했다. Turbo 캐시는 사용하지 않았다.
- native 버전 정책 비교는 실패했다. base·head 모두 1.0.12이며 예외 목록 제거로 nativeBuildDigest가 달라진다. 추가 config-plugins·plist·require-utils 갱신 후 fingerprint도 69babd73db4adcc831650aef85ea97153f94bd8d에서 c358fede6518b5929c62247bb41eb1edfdcb76ff로 바뀌었다. 초기 CLI 갱신만의 snapshot에서는 fingerprint가 같았으나 최종 상태에서는 같지 않다.
- 실제 검사기 compareNative가 '네이티브 구성이 변경됐습니다. 앱 버전을 증가시키세요.'로 거부하는 것을 확인했다. CI는 base의 검사기 파일을 사용하므로 현재 PR에서만 검사기를 수정해도 선행 정책 수정 전에는 해결되지 않는다. 공동 1.0.12 릴리스에 맞는 검사 기준은 사용자와 별도 결정하며 실패를 숨기거나 버전을 다시 올리지 않는다.
- 실제 IPA·CocoaPods/SPM 빌드·실기기 동작과 PostHog 수신은 미실행이다. 전체 check/build는 CI 대상이다. T040은 검사 정책 해결 전 완료로 표시하지 않으며 커밋·푸시하지 않았다.

### T043 공동 출시 정책과 T040 복원

- 선행 CI 작업은 별도 PR #725로 분리했다. Expo 작업의 의존성·예외 목록 제거와 문서만 선택해 복원했으며 stash 원본은 유지했다. CI 정책 코드와 제거한 IPA 게이트는 이번 PR에 포함하지 않는다.
- 공동 1.0.12는 유지한다. 사용자 최종 결정에 따라 IPA 기록·조회·대상 등록·수동 CI 조회·별도 릴리스 PR 강제를 계획에서 제거했다. 기존 Expo fingerprint 수신 호환성과 자동 OTA·수동 IPA 제출을 유지한다.
- 기존 T040의 버전 검사 실패는 과거 검증 결과다. #725는 main 85f32f64에 병합됐다. 현재 작업 브랜치·선행 스택에는 main을 임의로 merge/rebase하지 않았다. 실제 후속 PR 검사 전 base 동기화 상태를 확인한다.
- 복원 후 pnpm install --frozen-lockfile이 통과했다. 공급망 정책 검사는 약 1시간 전 캐시를 재사용했으며 이번에 새로 검사한 것으로 보고하지 않는다. Doctor 20/20, 모바일 타입 검사, 기존 테스트 24개 파일·339개는 새로 실행해 통과했다. Turbo 캐시는 사용하지 않았다.
- 이전과 같은 공개 환경(MOBILE_WEB_URL 미지정)으로 iOS snapshot을 새로 생성했고 복원 전 결과와 완전히 일치했다. fingerprint는 c358fede6518b5929c62247bb41eb1edfdcb76ff다. 보관한 선행 snapshot을 재사용해 최신 main의 정책으로 로컬 비교한 결과 nativeChanged=true·needsBuild=true로 통과했다. 이 비교는 실제 PR CI·빌드/OTA runtime 검증을 뜻하지 않는다. 바이너리·실기기 검증은 미실행이다.
- #725의 Verify·양 OS native 검사·PR 정책 검사는 성공했고 배포 job은 정상 생략됐다. 사용자가 main에 병합한 것을 확인했다. T040 구현·로컬 검증은 완료하며 실제 PR CI·스택 base 동기화와 T041 Expo 본체 업데이트는 후속으로 남긴다.

### T041 Expo 본체 업데이트

- T040 의존성은 73278395, 문서는 6f62f030으로 커밋하고 승인된 DongjaJ/expo-58-core 브랜치로 분리했다. 이 단계의 base는 DongjaJ/expo-58-tooling이다.
- pnpm으로 expo 58.1.0→58.1.1을 적용해 expo-modules-core도 58.2.0→58.2.1로 갱신됐다. lockfile은 직접 편집하지 않았다. Expo 본체의 오래된 install.exclude 항목을 제거하고 앱 버전 1.0.12는 유지했다.
- 설치는 통과했으며 공급망 정책 검사는 약 1시간 전 캐시를 재사용했다. 최종 Doctor 20/20, expo install --check, 모바일 타입 검사, 기존 테스트 24개 파일·339개는 새로 실행해 통과했다. Turbo 캐시는 사용하지 않았다. install --check는 남은 기존 제외 항목 4개를 검사하지 않는다.
- 같은 공개 환경으로 새 iOS fingerprint 4251a0a2fccee1e7a1c004e39172b270ea305187을 생성했다. 최신 main 정책을 임시 파일로 읽어 선행 도구 단계와 비교하면 nativeChanged=true·needsBuild=true다. 현재 스택의 정책 파일을 수정하거나 main을 병합하지 않았다.
- 사용자 요청으로 이번 Expo 업데이트의 실제 IPA·실기기 검증은 생략한다. CocoaPods/SPM·OTA 수신도 미검증이며 로컬 검사 통과를 네이티브 빌드 성공으로 간주하지 않는다. 전체 check/build는 CI 대상이다.

### 모니터링 역할 분리 — 사용자 결정

- PostHog는 운영 WebView 행동 분석·녹화, Sentry는 네이티브 JS 오류·크래시·회원 식별·소스맵/dSYM을 담당한다. 기존 T027 SDK 준비는 철회하고 T028~T032는 Sentry 작업으로 이관했다. Sentry 구현이 완료됐다는 뜻은 아니다.
- 앱 코드 사용처가 없는 posthog-react-native·@posthog/react-native-plugin·expo-application·expo-device·expo-localization 직접 의존성과 전용 catalog 항목을 제거했다. pnpm으로 lockfile을 갱신했으며 다른 Expo 패키지의 전이 의존성은 유지한다. 네이티브 초기화 코드는 추가하지 않았다.
- 제거 후 Doctor 20/20, 모바일 타입 검사, 기존 테스트 24개 파일·339개를 새로 실행해 통과했다. Turbo 캐시는 사용하지 않았다. 설치 공급망 검사는 기존 캐시를 재사용했다. 포맷·diff 공백 검사도 통과했다.
- 사용자 요청에 따라 실제 IPA·실기기 검증은 생략했다. 네이티브 빌드·OTA 수신 성공을 주장하지 않는다. 다른 Sentry 워크스페이스는 읽기만 했으며 변경하지 않았다.

## 정산 작성 단계와 실패 추적 ([YAP-160](https://linear.app/yappplus/issue/YAP-160))

- `a0432ef7` 기준으로 초기 조회 실패에도 시작이 기록되는 문제를 회귀 테스트로 재현했다. 수정 후 최초 복구에서만 시작을 기록하고 이후 오류 복구와 단계 왕복에서는 중복되지 않는다.
- 최종 변경에서 정산 폼·명단·제출 테스트 34건과 Stackflow 정산 흐름 7건을 직접 실행해 통과했다. 명단 확정, 최대로 진행한 단계에서의 이탈, 업로드 재시도, 저장 오류 분류, 분석 전송 예외와 허용 속성을 확인했다.
- SDK 초기화를 모의 실행해 일반 브라우저·Preview·개발·모킹·정적 콘텐츠·수집 비활성 설정에서는 초기화되지 않고 운영 WebView 조건에서 초기화되는 것을 확인했다.
- 변경 파일 포맷·린트, 웹 타입 검사와 분석·오류 수집을 끈 웹 빌드를 새로 실행했다. 모두 통과했고 Turbo 캐시는 사용하지 않았다. Vite의 500 kB 초과 청크 경고가 남았다.
- 브라우저 연결을 사용할 수 없어 수동 탐색은 확인하지 못했다. 실제 운영 WebView 수신·마스킹은 배포 후 확인한다.

## 2026-12-15 녹화 화면 재현 개선 ([YAP-168](https://linear.app/yappplus/issue/YAP-168))

### 변경 전 재현

- 기준 커밋은 `846edd78`이다. 운영 CSS와 PostHog 녹화기를 사용한 격리 실험에서 Chrome과 WebKit 모두 화면에는 홈 레이아웃이 적용됐지만 녹화 시작 후 추가한 스타일시트의 본문이 변경 기록에서 빠졌다.
- `href`만 남긴 대조군에서도 같은 문제가 발생했다. `href`를 가리고 `rel="stylesheet"`만 남기자 두 브라우저 모두 변경 기록에 홈 CSS 규칙이 포함됐다.
- CSS가 로드된 상태에서 녹화된 스타일과 상태 속성을 화면에 다시 적용해 비교했다. 출결 보고 화면에서 일부 SEED 요소의 간격은 40px에서 0px로, 바텀시트의 z-index는 7에서 2로 바뀌었다. 다크 모드 배경도 밝게 바뀌었다.
- 위 결과는 수정 전 격리 실험이다. 실제 회원의 녹화 원본이나 운영 WebView 재생 결과는 대조하지 않았다.

### 변경 후 확인할 항목

- 미실행 — T048·T049 마스킹 함수 회귀 테스트와 관련 웹 검사
- 미실행 — T050 [Chrome·WebKit 초기 녹화 및 변경 기록 검증](quickstart.md)
- 배포 후 확인 — T051 배포 SHA, 운영 WebView 새 녹화의 화면 재현과 검증용 개인정보 노출 건수

### 인라인 스타일 정책 변경

- 사용자 결정에 따라 CSS 속성과 변수는 원본을 보존한다. 스타일에 개인정보를 넣지 않는다는 전제를 적용하며 URL이 포함된 인라인 스타일 요소의 기존 차단은 유지한다.
- 격리된 Chrome·WebKit에서 PostHog 녹화기의 초기 스냅샷과 변경 기록을 새로 확인했다. CSS 변수·레이아웃 값이 기록되고 검증용 aria-label·title은 기록되지 않았다. 실제 운영 WebView와 전체 화면 검증은 미실행이다.

## 뒤풀이 참석 응답과 홈 배너 전환 (YAP-157, 2026-12-22)

- `ab98bc46` 기반 작업 트리에서 웹 타입 검사와 변경 코드 린트를 통과했다. 검증 중 갱신된 `origin/main 3fc18c05`의 린트 규칙도 별도로 적용해 통과했다.
- 초기 병렬 실행에서 일부 화면 로딩·탐색 대기가 실패했다. 최종 홈·뒤풀이·Stackflow·분석 Vitest는 단일 워커, 테스트 제한 시간 20초, 재시도 1회 허용으로 28개 파일 530개 모두 통과했다. Turbo 캐시 없이 실행했으며 변경 파일 포맷과 공백 검사도 통과했다.
- 로컬 Chrome(390×844, `http://localhost:3001`, MSW, 브리지 없음)에서 홈 배너 키보드 진입, 최초 참석 제출, 불참으로 수정, 뒤로가기와 커뮤니티 목록 재진입을 확인했다. URL에 출처가 노출되지 않았다.
- [HogQL](contracts/dining-conversion.md)을 PostHog에서 합성 입력과 빈 집합으로 실행했다. 여섯 지표가 기대값과 일치했고 분모가 0이면 비율이 NULL이었다. 대시보드는 변경하지 않았다.
- 운영 API 호환성과 배포 후 운영 WebView 수신·실제 제출률은 [릴리스 검증](quickstart.md#뒤풀이-전환-yap-157)에 남긴다.
