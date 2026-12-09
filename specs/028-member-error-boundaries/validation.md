# 검증 기록

## 1단계 공식 등록 — 2026-11-25

- 이슈 [#581](https://github.com/YAPP-admin/yapp-plus-frontend/issues/581) 생성·조회 완료. 담당자 DongjaJ, 상태 OPEN. 연결 도구 403 뒤 gh 사용.
- 사용자 요청으로 이슈·등록·2단계 진행 승인 확인. 체크리스트 미체크 2개는 당시 승인 대기 기록이며 이번 승인·이슈 연결로 충족; 마커는 보존.
- HEAD ef237145, origin/main b066fd5d. 시작 시 clean, 0 ahead/103 behind, 회원 웹·공용 UI 차이 없음. 브랜치·이력·commit·push·PR 변경 없음.
- setup-plan·setup-tasks·check-prerequisites 성공. feature.json은 로컬 연결 상태다. 문서 11개 링크·T001~T050 ID·diff 공백 검사 통과.

## 2단계 구현·자동 검증 완료 — 수동 검증·리뷰 대기

- ErrorState·개발 미리보기·Storybook 사례 추가. 구현 전 신규 모듈 부재 실패 확인 후 신규 4개 테스트 통과. lint 규칙 및 위치 테스트의 status 조회 범위 오류 수정.
- `node --run check` 통과(exit 0). 마지막 실행: lint·typecheck 각 7개 중 웹만 신규/6개 캐시, 테스트 웹 574·관리자 718개 신규/공용 UI·브리지·모바일 3개 작업 캐시.
- `node --run build` 통과(exit 0), 웹·관리자·Storybook 3개 모두 신규 실행. chunk 크기 경고 있음. 운영 웹 번들에서 미리보기 문구 제외 확인.
- Chrome에서 그림·안내·액션 렌더링과 접근성 트리 확인. 브라우저 host unavailable 및 사용자 조작 충돌로 320px·실제 키보드/터치·스크린 리더·WebView 확인과 화면 파일 저장은 미완료.
- origin/main merge-base 대비 untracked 포함 +795/-4, 합계 799줄. 650줄 분리 검토: 명세 등록 574줄·UI/테스트 225줄을 별도 PR 단위로 유지. PR 생성 전 base·크기 재확인.
- 로그는 `.context/member-error-boundaries/{check,build,dev}.log`, 초안 검증 이력은 같은 디렉터리 validation.md에 보존. T008 수동 검증·리뷰 후 3-A 진행; 현재 3-A 미착수.

## 3-A 구현·자동 검증 완료 — 사용자 리뷰 승인

- `LocalErrorBoundary`가 수동 Query reset을 공통화하고, 앱의 오류 판별 Context가 위임을 결정한다. 화면 복귀는 fallback을 유지하며, 3-B 전에는 기본 정책이 모든 오류를 지역 처리하므로 인증 전파는 활성화하지 않는다.
- 기존 `QueryBoundary`·`ScreenQueryBoundary`는 같은 public props를 유지하는 호환 래퍼로 바꿨다. `AppErrorBoundary`는 Provider 바깥에서 새로고침·홈 링크만 제공한다.
- 구현 전후 웹 경계 테스트 73개 파일·578개 테스트 통과. `node --run check` 통과(exit 0): 웹 lint·typecheck·test는 신규 실행, 다른 작업은 Turbo 캐시를 재사용했다.
- `node --run build` 통과(exit 0): 웹 build는 신규 실행, admin·storybook build는 캐시 재사용했다. 기존 500kB 이상 chunk 경고는 유지된다. 사용자 리뷰 뒤 `e68c4604 feat(web): 지역·앱 오류 경계를 추가`로 커밋했다.

## 3-B 구현·자동 검증 완료 — 사용자 리뷰 승인

- `ApiError`의 최종 401과 브리지 `ERROR/AUTH_REQUIRED`만 재인증 필요로 정규화했다. 일반 403·네트워크·서버 오류는 제외하며, 이전 계정의 늦은 오류는 별도로 판별하지 않는다.
- GET 갱신이 성공하면 기존처럼 한 번만 재전송한다. 재전송 뒤 401은 QueryCache에서 업무 cache를 정리하고 `AUTH_REQUIRED` 상태로 전환한다. native 자격 삭제·자동 로그인·자동 제출은 수행하지 않는다.
- 모든 Local 경계는 Provider의 인증 판별 정책으로 상위 AuthErrorBoundary에 위임하며, 보호 Activity는 콘텐츠를 먼저 숨긴 뒤 최상단에서 Login으로 한 번 교체한다.
- 집중 회귀: auth 오류 분류·최종 401·브리지 AUTH_REQUIRED·Stackflow 로그인 이동 4개 파일 52개 테스트 통과. `node --run check` 통과(exit 0): 웹 lint·typecheck·test 74 파일 588개는 신규 실행, 나머지 4개 작업은 Turbo 캐시를 재사용했다.
- `node --run build` 통과(exit 0): 웹 build는 신규 실행, admin·storybook build는 캐시 재사용했다. 기존 500kB 이상 chunk 경고는 유지된다.
- `node --run build` 통과(exit 0): 웹 build는 신규 실행, admin·storybook build는 캐시 재사용했다. 기존 500kB 이상 chunk 경고는 유지된다. 실제 WebView·동시 요청 수동 확인과 단계 리뷰는 대기한다.

## 4-A 구현·집중 검증 완료 — 리뷰 대기

- 완료된 일반 조회 오류만 `useThrowQueryError`가 Local 경계로 전달한다. 재시도 요청 중 및 무한 목록의 다음 페이지 오류는 보존해 이후 목록 단계가 처리한다. Query reset 직후에는 TanStack Query의 reset 상태를 존중해 이전 오류를 즉시 다시 던지지 않는다.
- 일정은 성공 cache의 재조회 실패 때 이전 목록을 함께 제거하고 page `ErrorState`로 교체한다. 재시도 성공 시 목록으로 돌아온다.
- 공지 상세는 헤더를 경계 밖에 유지하고, 일반 재조회 실패 때 본문을 page `ErrorState`로 교체한다. 읽음 저장이 이미 성공한 뒤의 후속 상세 재조회 실패는 성공 결과와 별개로 기존 본문을 유지한다.
- 집중 회귀: query 정책·일정·공지 상세 3개 파일 26개 테스트 통과. `node --run check` 통과(exit 0): 웹 lint·typecheck·test 75개 파일 592개 테스트는 신규 실행했고, 나머지 작업은 Turbo 캐시를 재사용했다. 이어진 확인 실행은 전체 5개 test 작업의 캐시를 재사용했다.
- `node --run build` 통과(exit 0): 웹 build는 신규 실행, admin·storybook build는 캐시를 재사용했다. 기존 500kB 이상 chunk 경고는 유지된다. 실제 좁은 화면·키보드·스크린 리더·WebView 확인은 대기한다.
- 현재 4-A 작업 트리는 신규 파일을 포함해 +139/-128, 합계 267줄이다. 다만 현재 HEAD의 `origin/main...HEAD`는 이미 +1327/-70, 합계 1397줄이며, 이 변경을 커밋하면 예상 PR 범위는 +1466/-198, 합계 1664줄이다. 800줄 제한을 충족하려면 PR 생성 전 기존 커밋을 독립 검토 단위로 분리해야 한다.
- 수동 화면 확인과 4-A 사용자 리뷰 뒤에만 4-B를 진행한다.

## 4-B 구현·집중 검증 완료 — 사용자 리뷰 승인

- 홈의 주간 세션·주간 공지는 성공 cache 재조회 실패 때 각각 `ErrorState(section)`로 교체해 서로와 바로가기를 유지한다. 사진 상태의 원시 ErrorBoundary는 Local 경계로 바꿔 일반 오류를 section UI로 표시하고 인증 오류는 상위로 전달한다.
- 프로필과 출석 현황은 각자의 query 오류만 교체한다. 출석 규칙 다이얼로그·메뉴와 정상 형제 영역은 경계 밖에 유지한다. 결석 경고 실패도 출석 내역과 독립된 section 오류로 표시한다.
- Stackflow 회귀는 성공 cache의 출석 현황 재조회 실패 뒤 상세 왕복으로 요청을 추가하지 않고, 수동 재시도로만 복구하는 경로를 확인한다. 집중 회귀 5개 파일 109개 테스트가 통과했다.
- `node --run check`가 통과했다(exit 0). 웹 lint·typecheck·test는 신규 실행했고, 나머지 패키지 작업은 Turbo 캐시를 재사용했다. `node --run build`도 통과했다(exit 0): 웹 build만 신규 실행, admin·Storybook은 캐시 재사용. 기존 500kB 이상 웹 chunk 경고는 유지된다.
- 이번 4-B 작업 트리는 +184/-149, 합계 333줄이다. 현재 커밋 기준 `origin/main...HEAD`는 +1463/-194, 합계 1657줄이므로 4-B를 커밋하면 누적 PR은 약 1990줄이 된다. 800줄 제한을 충족하려면 PR 생성 전에 기존 커밋을 독립 검토 단위로 분리해야 한다.
- 성공 cache 재조회 실패의 이전 DOM 교체와 복귀 중 자동 재요청 방지는 화면 수동 확인으로 재현할 수 없는 흐름이므로, 집중 회귀로 검증했다. 사용자는 그 자동 검증을 정책 근거로 승인했다.
- 실제 320px 화면·키보드·스크린 리더·터치·WebView 수동 확인은 대기한다. 4-C는 별도 사용자 진행 승인 뒤에만 시작한다.

## 4-C 구현·자동 검증 완료 — 리뷰 대기

- 코드 출석·사전 출결 보고는 `BottomSheet` 셸 안에 Local 경계를 둔다. 완료된 주간 조회 오류는 공통 `ErrorState(section)`로 내부 폼을 교체하고, 수동 재시도 뒤 새 폼으로 열어 입력을 초기화한다. 제출 Mutation·위치·입력 검증 오류는 경계 밖 정책으로 유지한다.
- 팀 사진은 선택한 사진 Provider를 경계 밖에 유지하고, 팀원 조회·선택 폼만 `ActivityScreen` 안의 Local/page 경계로 교체한다. 재시도는 기존 사진으로 새 팀원 선택 폼을 연다.
- 알림 설정의 일반 조회 오류는 항목 전체를 `ErrorState(section)`로 교체한다. `UNSUPPORTED`·`PERMISSION_REQUIRED` 브리지 결과와 OS 권한 거부, 변경 Mutation 실패·재시도는 기존 전용 안내를 유지한다.
- 집중 회귀: 코드 출석·출결 보고·알림 설정 3개 파일 48개, Stackflow 팀 사진 1개 파일 37개 테스트가 통과했다. 성공 cache 재조회 실패의 이전 선택 제거와 수동 재시도, 일반 제출 실패의 입력 보존, 미지원 예외를 확인했다.
- `node --run check`와 `node --run build`가 통과했다(exit 0). 최초 check에서 웹·관리자·모바일 lint/typecheck/test와 API lint/typecheck, build에서 웹·관리자는 새로 실행했고 UI·브리지·Storybook 작업은 Turbo 캐시를 재사용했다. 기존 500kB 이상 chunk 경고는 유지된다.
- 실제 320px 화면·키보드·스크린 리더·터치·WebView 수동 확인은 대기하며, 4-C 사용자 리뷰 후에만 5단계를 진행한다.

## 5단계 구현·자동 검증 완료 — 리뷰 대기

- 공지·알림·출석 목록은 첫 조회와 성공 cache 재조회의 일반 실패를 가까운 `ErrorState`로 교체한다. 다음 페이지의 일반 실패만 기존 항목을 유지하고 observer를 해제해 자동 재요청하지 않으며, 사용자의 `다시 시도`로만 복구한다.
- `useThrowQueryError`는 다음 페이지 오류 중에서도 상위 정책이 위임 대상으로 판별한 오류를 다시 던진다. 따라서 최종 401은 목록 안의 안내로 남지 않고 `AuthErrorBoundary`·계정 가드로 전달된다.
- 집중 회귀: query 정책·공지·알림·출석·Stackflow 계정 경계 5개 파일 52개 테스트와 웹 타입 검사가 통과했다. 공지·알림의 재조회 교체, 다음 페이지 실패 뒤 항목 유지·observer 중단·수동 복구, 출석의 동일 흐름, 다음 페이지 최종 401 뒤 Login 한 번 이동을 확인했다.
- `node --run check`와 `node --run build`는 모두 exit 0으로 통과했다. check에서는 웹 lint·typecheck·test가 새로 실행되고 나머지 패키지 작업은 Turbo 캐시를 재사용했다. build에서는 웹 build가 새로 실행되고 admin·Storybook은 캐시를 재사용했다. 기존 500kB 이상 웹 chunk 경고는 유지된다.
- 전체 check 중 기존 홈의 TEAM APPROVED 사진 상태 테스트가 한 번 일시적으로 실패한 로그가 있었으나, 명령은 exit 0이었고 같은 테스트 단독 재실행 및 웹 전체 테스트 재실행은 exit 0으로 통과했다. 이번 목록 오류 변경과 직접 관련 없는 기존 비결정성 가능성으로 기록한다.
- 현재 `origin/main` 대비 작업 트리는 문서 포함 800줄 제한을 초과한다. PR 생성 전 4-C와 5단계를 독립 검토 단위로 분리해야 한다. 실제 좁은 화면·키보드·스크린 리더·터치·WebView 수동 확인은 다음 리뷰에서 대기한다.

## 6-A 구현·자동 검증 완료 — 리뷰 대기

- `MutationCache`는 업무 Mutation의 최종 `ApiError(401)`만 현재 로그인 세션의 `AUTH_REQUIRED`로 바꾼다. 기본 `throwOnError`도 같은 조건에서만 활성화해 보호 Activity의 `AuthErrorBoundary`까지 전달한다. 일반 400·403·네트워크·브리지 오류는 각 입력·롤백 UI가 계속 소유한다.
- 네이티브 로그인·가입·로그아웃·탈퇴 Mutation은 `meta.authOperation`과 `throwOnError: false`로 업무 정책에서 제외했다. 기존 `AuthResult`·callback·중복 인증 수명은 변경하지 않았다.
- 공지 읽음 저장의 최종 401은 낙관적 상태를 남기지 않고 Login으로 한 번 이동한다. GET 전용 토큰 갱신은 Mutation에서 시작하지 않는다. 출석 코드의 기존 401 로컬 복구 기대는 제거하고, 일반 검증·서버·응답 유실 실패의 입력 보존은 유지했다.
- 집중 회귀: Provider·인증 작업·Account 경계·공지 상세·코드 출석·사전 보고·알림 설정 9개 파일 117개 테스트와 웹 타입 검사가 통과했다. 일반 읽음 롤백, 사전 보고 입력 보존, 성공 뒤 재조회 실패의 분리, 알림 브리지 실패 유지, 인증 Mutation 자체의 정책 제외를 확인했다.
- `node --run check`는 포맷 1건을 수정한 재실행에서 exit 0으로 통과했다. 웹 lint·typecheck·test는 새로 실행했고 나머지 패키지 작업은 Turbo 캐시를 재사용했다. `node --run build`도 exit 0으로 통과했으며 웹 build만 새로 실행, admin·Storybook은 캐시 재사용했다. 기존 500kB 이상 웹 chunk 경고는 유지된다.
- 팀 사진 제출의 presign·최종 제출·PUT·결과 불명 원인 보존(T043–T045)은 아직 변경하지 않았다. 이 6-A 리뷰 뒤 별도 단계로 진행한다.

## 6-B 구현·자동 검증 완료 — 리뷰 대기

- 팀 사진 제출은 presign과 최종 접수의 최종 `ApiError(401)`을 `SubmissionError`로 변환하지 않고 바깥 제출 Mutation까지 보존한다. 전역 `MutationCache`와 `AuthErrorBoundary`가 이를 소유하므로 사진 폼에는 원문 오류나 로컬 재시도 안내가 남지 않고 Login으로 한 번 이동한다. Mutation에서 GET 토큰 갱신이나 자동 재제출은 시작하지 않는다.
- 서명 URL `PUT` 실패와 presign의 일반 실패는 재제출 가능한 `SubmissionError('failed')`로 유지한다. 최종 접수가 201이 아니거나 결과 형식이 유효하지 않으면 `SubmissionError('unknown')`으로 바꿔 기존 홈 복귀·재제출 차단을 유지한다. 성공 접수와 이후 조회 실패를 하나의 실패로 합치지 않는다.
- 바깥 제출 Mutation은 `SubmissionError | ApiError`를 정확히 표현하되, 폼에는 `SubmissionError`만 반환한다. 따라서 인증 원문의 메시지가 화면에 노출되지 않으며, 일반 오류의 선택값·사진 초안·재제출 정책은 유지된다.
- 집중 회귀: 사진 제출 모델·폼·화면·Stackflow 계정 경계 5개 파일 79개 테스트와 웹 타입 검사가 통과했다. presign/최종 제출401 원본 보존, PUT403 로컬 실패, 201 이외 접수 불명, 중복 제출·폼 이탈·성공 접수, 실제 presign401 뒤 Login 한 번 이동과 GET 갱신 미실행을 확인했다.
- 사용자가 제외를 명시한 이전 계정의 늦은 오류 경합은 테스트·구현 범위에 다시 넣지 않았고 T043의 과거 작업 문구도 이를 반영했다.
- `node --run check`는 새 테스트 파일의 포맷과 type import 두 건을 정리한 재실행에서 exit 0으로 통과했다. 웹 lint·typecheck·test는 새로 실행했고 나머지 패키지 작업은 Turbo 캐시를 재사용했다. `node --run build`도 exit 0으로 통과했으며 web·admin·Storybook build는 Turbo 캐시를 재사용했다. 기존 500kB 이상 웹 chunk 경고는 유지된다. 실제 WebView 수동 확인은 이 리뷰 단위에서 아직 실행하지 않았다.

## 7단계 통합 정리·자동 검증 완료 — 최종 리뷰 대기

- 공용 호환 래퍼 `QueryBoundary`·`ScreenQueryBoundary`를 제거하고, 일정·공지 상세·홈·프로필·출석·공지 목록·알림 목록 소비자를 각 화면의 `LocalErrorBoundary` 조합으로 이전했다. 404와 업무 전용 오류 화면은 유지했다.
- 출석의 `AttendanceQueryError`는 경계 reset context를 사용하므로, 해당 화면 안에만 작은 `AttendanceFallbackBoundary` 어댑터를 남겼다. 공용 호환 계층이나 자동 복귀 reset은 다시 추가하지 않았다.
- `query-recovery`·`account-boundary`와 영향을 받는 화면 집중 회귀 9개 파일, 105개 테스트 및 웹 typecheck가 통과했다. 성공 cache 재조회 실패 시 정상 DOM 교체, 수동 재시도만의 복구, 화면 복귀 시 자동 재요청 없음, 최종 401의 Login 단일 이동을 다시 확인했다.
- `rg`로 공용 `QueryBoundary`·`ScreenQueryBoundary` 사용처와 파일이 남지 않은 것을 확인했다. 문서의 오류 복구·인증 전환 정책, 조사 근거, quickstart 동시 401 시나리오, 명세 상태를 현재 구현에 맞게 갱신했다.
- `node --run check`와 `node --run build`는 모두 exit 0으로 통과했다. 마지막 check의 5개 작업은 Turbo 캐시를 재사용했고, build는 웹만 새로 실행하고 admin·Storybook은 캐시를 재사용했다. 의도적으로 오류를 던지는 경계 테스트의 stderr는 성공한 테스트 출력이다. 기존 500kB 이상 웹 chunk 경고는 유지된다.
- 실제 브라우저 320px, 키보드·스크린 리더·터치와 네이티브 WebView 수동 확인은 이 단계에서 실행하지 않았다. 자동 테스트가 정책 회귀를 보장하지만, 실제 표시·입력 환경의 잔여 위험으로 남는다.
- 복구가 필요하면 이 단계의 두 공용 파일 삭제와 화면별 `LocalErrorBoundary` 이전만 되돌리면 된다. API·생성 SDK·브리지 공개 계약은 변경하지 않았다. 현재 merge-base 대비 누적 변경은 +1,151/-508, 합계 1,659줄이므로 800줄 제한을 초과한다. PR 생성 전에 기존 단계 커밋을 독립 검토 단위로 분리해야 한다.

## 2026-12-09 화면 복귀·갱신 실패 정책 후속 검증

- 사용자 확정 정책: 기존 refetch 유지, 성공 데이터가 있는 일반 갱신 실패 숨김. [후속 계획](screen-return-policy.md)을 적용했다.
- 공통 복귀 훅은 변경하지 않았다. stale 기본값과 홈의 always 예외를 유지하고 resetQueries 실험은 폐기했다.
- 초기 오류·API 401/403·앱 위임 인증 오류·추가 페이지 실패는 각각 기존 경계와 재시도를 유지했다.
- 일반 갱신 실패 후 무한 목록의 추가 조회가 막히는 문제를 공지 회귀 테스트로 수정 전 재현하고 수정 후 통과했다.
- 관련 19개 파일의 342개 사례를 새로 실행해 통과했다. 재실행은 중복 집계하지 않고, 같은 제목의 매개변수 사례는 구분했다. Turbo 캐시 재사용은 없다.
- 포함 범위: 공통 오류 정책, 일정·홈·MY·공지·알림·출석·알림 설정, 뒤풀이·정산, 출석 코드·보고, Stackflow 복귀 12개·인증 통합 44개 사례.
- 일부 초기 실행은 조회 대기·파일 처리 시간 초과로 실패했다. 마지막 전체 묶음의 홈 1개와 보고 1개는 해당 사례를 별도 실행해 5개 모두 통과했다. 미해결 테스트 실패는 없다.
- 웹 typecheck, 변경 파일 oxfmt·oxlint, git diff --check를 새로 실행해 통과했다. 전체 check/build는 로컬에서 반복하지 않았다.
- Safari·로컬 MSW로 393px 주요 화면과 320px 대표 화면, 일정 왕복·초기 오류·재시도 복구를 확인했다. 픽셀 비교 방식의 자동 시각 회귀 검증은 아니다.
- 실제 서버·WebView·VoiceOver·OS 알림 권한 변경·다크 모드는 미검증이다. 출결 보고는 브라우저 로그인 필요 안내까지만 확인했다.
- 별도 발견: 기존 320px 정산 대상 선택 화면의 헤더·하단 버튼 가로 잘림. 후속 조회 정책 diff에 CSS 수정은 포함하지 않았다.
- 캡처·상세 검수·개별 실행 결과·집계 근거는 `.context/visual-review/`에 보관했다. 검수용 browser.ts 변경은 모두 제거했다.
- 증빙 UI PR #807의 commit 이후 로컬 변경으로 분리했으며 후속 commit·push는 하지 않았다.
