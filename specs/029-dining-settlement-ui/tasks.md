# 작업 목록: 회식·정산 UI와 API 연결

**입력**: [명세](spec.md), [계획](plan.md), [모델](data-model.md), [계약](contracts/ui.md)
각 단계는 사용자 리뷰 단위다. 새 UI 단계마다 해당 Figma 상세와 Modern Web Guidance 1.0.0을 조회한다.
인접 테스트를 먼저 작성하고 해당 단계의 정책·동작만 확인한다. API 연결 검증은 테스트 응답을 사용하며 실제 회원 데이터를 변경하지 않는다.

## 기수 필터 후속 작업 — 2026-12-14 · YAP-112

기존 R/T 작업과 별개이며 [계획](plan.md)의 G0~G3을 따른다. 각 단계 완료 후 리뷰받는다.

- [x] G001 최신 main `b291a124` fast-forward·작업 트리 확인, [YAP-112](https://linear.app/yappplus/issue/YAP-112) 생성
- [x] G002 FR-022~028·후보 계약·구현 순서·검증 기준 문서 반영
- [x] G003 문서 검증 결과·변경량 리뷰 후 G1 진행 확인
- [x] G101 후보 전용 생성 스키마 전환과 기수 ID 보존·검증 회귀 테스트
- [x] G102 기수 목록 Query·등록 기본 기수·기수/이름/선택 필터·결정적 fixture 연결
- [ ] G103 필터 밖 선택·전체 집계·추가 요청 없음과 빈 기수 자동 검증 완료. 브라우저 확인·G1 최종 리뷰 대기
- [x] G201 수정 후보·기존 대상 연결 및 기수 없는 기존 선택·미조회 대상 보존 구현과 후보에 없는 기존 대상의 제출 회귀 검증
- [ ] G202 부모 필터 수명·단계 왕복 및 등록·수정 오류 재시도 시 초안 보존 검증 완료. 기수 삭제 후 재선택 검증 대기
- [ ] G203 수정 제출 ID·중복 제거·완료자 잠금·수동 금액 보존 검증 후 G2 리뷰
- [ ] G301 Storybook 사례·브라우저 접근성, 관련 테스트·포맷/린트·웹 타입 검사와 결과 기록
- [ ] G302 실제 base diff에 따라 PR 분리 여부 확정, 분리 시 PR별 하위 Linear 이슈 생성·연결
- [ ] G303 승인된 commit·push·Draft PR·CI·리뷰·main 병합 결과와 SHA 확인
- [ ] G304 운영 API 계약·배포 여부와 실기기 미확인 항목을 구분해 최종 보고

## 현재 작업 — 2026-12-10 연결 계획·모임 준비 화면 보완

R 접두사는 현재 0~6단계 작업이다. 아래 T 작업은 과거 구현 기록이며 완료 표시는 현재 운영 연결 완료를 의미하지 않는다.

### 0단계 — 문서 정리

- [x] R001 `spec.md`, `data-model.md`, `contracts/ui.md`에 단일 응답·직접 선택·화면 상태표 반영
- [x] R002 `contracts/api.md`, `remaining-work.md`에 해결된 Q1·Q2·후보 전체 조회·완료 날짜와 요청 완료 B1·B2 구분
- [x] R003 `plan.md`, `issue-draft.md`, 검수 문서에 운영 공개·0~6단계·검증·복구 기준 반영
- [x] R004 문서 검사 결과·변경량 제출 후 사용자 리뷰와 1단계 진행 확인

### 1단계 — 참석 제출·수정 (R004 이후)

PR 크기 기준에 따라 1A 첫 제출·오류와 1B 수정·탐색 검증으로 나누며 각각 리뷰한다. 1A는 `4e4679b3`으로 커밋했고 1B도 사용자 리뷰 후 `0be3c68f`으로 커밋했다. 이후 2단계는 명단 연결과 차수별 임시 코드 정리로 나누어 리뷰한다.

- [x] R101 `pages/dining` 상세의 OPEN·미응답 상태에 단일 투표 폼·실제 일시 연결
- [x] R102 참석 수정 페이지에 기존 응답 초기값·취소·마감 입력/서버 오류 처리
- [x] R103 `respondMutation` 중복 차단·실패 초안 보존·성공 후 상세/목록/참석자 무효화 연결
- [x] R104 첫 제출·수정·취소·미선택·중복 클릭·일반 실패·제출 중 마감·직접 URL/복귀/새로고침 자동 검증·1B 사용자 리뷰 완료

### 2단계 — 명단·마감 (1단계 리뷰 이후)

2A 명단·마감 연결은 사용자 리뷰 후 `2c4adb44`으로 커밋했다. 2B 전체 정리는 1,000줄을 넘으므로 2B-1 미사용 UI·전용 스타일과 2B-2 모델·fixture 정리로 나누어 각각 리뷰한다. 2B-1은 사용자 리뷰 후 `9ea25081`으로 커밋했고, 2B-2 모델·fixture 정리도 리뷰 후 `290fd5f6`으로 커밋했다.

- [x] R201 응답자 전용 커서 명단과 서버 집계·회원 정보 표시, 미응답 요청 차단
- [x] R202 마감 미응답 안내·응답자 읽기 전용 결과·정산 개시 화면 연결
- [x] R203 차수별 모델·컴포넌트·fixture의 참조를 확인하고 미사용 구현 제거. 현재 목록·상세의 마감 표시 계산과 테스트는 유지
- [x] R204 응답 전 요청 없음·불참 응답자·빈 명단·여러 페이지·실패 보존/재시도·마감 자동·브라우저 검증 완료, 2A·2B-1 사용자 리뷰 완료, 2B-2 정리 검증·사용자 리뷰 완료

### 3단계 — 운영 공개·역할 (2단계 리뷰 이후)

- [x] R301 정산 Activity·마이페이지 메뉴·상세 정산 영역의 DEV 제한 제거, 인증과 개발 데이터 경계 보존
- [x] R302 본인 현황/요약과 납부자 송금/상세로 링크·API 분리, 1인 청구액 표시 수정
- [x] R303 사용자 결정에 따라 기존 API 기반 마이페이지 목록을 선연결, 다음 날 한국 자정 개시 유지
- [ ] R304 운영 모드·역할별 API·직접 진입/복귀·권한/ID·정산 0/1/여러 건·계정 전환·개발 데이터 제외 검증 후 리뷰. 구현·자동/브라우저 검증과 Figma 리뷰 완료, 최종 서버·계정 전환 검수 대기

### 3단계 후속 — 모임 준비 화면 (B1·B2와 독립)

- [x] R310 `spec.md`, `plan.md`, `tasks.md`, `contracts/ui.md`에 운영 공개·`dining` 기본값·URL 복원·검증 기준 반영
- [x] R311 문서 포맷·링크·정책 일관성 검사와 변경량 제출 후 사용자 리뷰·화면 구현 진행 확인
- [x] R312 `TabsState`·Stackflow params/route decode·`tabUrl`·`useTabsUrl`·`TabLink`에 `communityTab` 연결. 누락·잘못된 값은 `dining`, 모임은 `/dining?tab=moim`, 전환은 `replaceStep`이며 별도 redirect 없음
- [x] R313 `DiningListPage`의 헤더·탭과 뒤풀이 조회 경계를 분리하고 SEED 탭 연결. 뒤풀이 패널은 첫 방문까지 조회하지 않고 이후 필터·목록 상태 유지
- [x] R314 Figma `2946:17412`·Modern Web Guidance 1.0.0 확인 후 로컬 공사 일러스트와 준비 문구 배치. 기존 하단 메뉴·safe-area 재사용
- [ ] R315 기본값·직접 진입·하단 탭 왕복·필터 보존·오류 중 전환·모임 직접 진입 시 목록 요청 없음 자동 검증과 Chrome 393px 화면 캡처 완료. 키보드/스크린 리더/터치·320px·테마·실제 WebView 검수 대기

### 4단계 — 작성자 응답 제한 해제 (3단계 리뷰·B2 반영 이후)

- [ ] R401 서버 환경/버전·공식 계약 확인, 필요할 때 SDK 재생성 및 소비자 타입 검사
- [ ] R402 참석 여부를 작성 진입 조건에서 제외하고 후보·사진 업로드/접수·생성 전체 검증
- [ ] R403 응답 3상태·사진 유무·마감 뒤 등록·실패 초안 보존·응답 불변·미초대/수정 권한 경계 확인 후 리뷰. 프론트의 참석 응답 진입 조건은 이미 제거했고 서버 전체 흐름 검증 대기

### 5단계 — 마이페이지 실제 조회 (사용자 승인으로 기존 API 선연결, B1 반영 후 범위 검증)

- [x] R501 정산용 뒤풀이 커서 Query와 실제 로그인 회원 연결, 커뮤니티 캐시·개발 예시 분리
- [x] R502 로드한 뒤풀이별 첫 정산 페이지와 `nextCursor` 자동 후속 조회, 부분/실패 상태·재시도 연결
- [x] R503 보낼 돈 합계/완료/대상 없음과 받을 돈 정산별 요약 연결
- [x] R504 미초대 납부자 일반 상세 호출 제거, 탭/필터/URL 복원·변경 후 캐시 갱신
- [ ] R505 1페이지 종료·추가 페이지·중간 실패·미초대·동시 역할·일부/전체 완료·복원·합계 갱신 검증 후 리뷰. 기존 API 연결·자동 검증 완료, B1 반영 후 미초대 대상의 실제 조회 범위 검증 대기

### 6단계 — 통합 (5단계 리뷰 이후)

- [ ] R601 `plan.md`의 투표·명단·등록·송금/되돌리기·수정·미초대 납부자 흐름 검수
- [ ] R602 인증 만료·계정 전환·권한 없음·삭제·직접 URL/새로고침과 운영 빌드 개발 데이터 제외 확인
- [ ] R603 브라우저 화면/접근성과 실제 WebView 사진/클립보드 결과·미실행 환경 구분 후 최종 리뷰

## 과거 작업 기록

이하 0~12단계와 T 작업의 보류 사유는 당시 기록이다. 최신 정책·선행 조건·남은 작업은 위 R 작업을 따른다.

## 0단계 — 준비

- [x] T001 `specs/029-dining-settlement-ui/spec.md`와 설계 문서에 사용자 선택·기본값·제외 범위 기록
- [x] T002 `specs/029-dining-settlement-ui/issue-draft.md`에 템플릿 기반 초안 작성
- [x] T003 `specs/029-dining-settlement-ui/validation.md`에 사용자 0단계 리뷰·이슈 연결 기록

## 3단계 — 공유 기반

목표: 화면에서 사용할 읽기 전용 입력과 순수 계산을 준비한다. 독립 검증은 금액·명단 모델 테스트다.

- [x] T004 `apps/web/src/features/settlement/model/settlement-model.test.ts`에 명단·버림·재계산·집계·잠금·정산 개시 시각(한국 자정·월말·연말) 사례 추가
- [x] T005 `apps/web/src/features/settlement/model/settlement-model.ts`와 `apps/web/src/features/settlement/index.ts`에 최소 타입·계산 공개
- [x] T006 `apps/web/stackflow/src/development/settlement-fixtures.ts`에 정산 0·1·2건·일부/전체 완료 입력 작성
- [x] T007 `specs/029-dining-settlement-ui/validation.md`에 모델 검사·변경량과 3단계 리뷰 기록

## 4A API 반영 — 기존 4A 리뷰 보완

- [x] T044 #580 반영 main으로 rebase하고 미커밋 참석 UI 변경 복원
- [x] T045 생성 SDK의 참석·명단·정산 계약을 기존 계획과 대조하고 `contracts/api.md`에 차이 기록
- [ ] T046 Q1 백엔드 답변과 Q2 명단·열람 계약을 확인해 참석 화면 계약 반영
- [ ] T047 목록·상세 생성 Query 연결과 통합 DiningPage·Context·useCallback·finished ref 제거는 완료. 차수별 응답 Mutation·명단 연결은 보류
- [ ] T048 제출 성공·실패·취소·마감과 상세 재조회 검증 후 4A 재리뷰

## 4A단계 — US1 참석 신청·수정 URL 분리 (P1)

상태: 통합 DiningPage·Context·useCallback·finished ref를 제거했다. 목록·상세는 실제 생성 Query와 인증 경계를 사용한다. 신청은 같은 상세 Query로 준비 중/마감 안내만 표시한다. 차수 입력·저장은 Q1·Q2 해결 후 연결한다. T008~T010은 최신 계약으로 재검토하므로 체크를 해제한다. Q1·Q2 답변 전 저장 연결을 진행하지 않는다.

목표: 목록은 상세로, 상세의 신청·수정은 별도 화면으로 이동한다. 직접 진입·제출·취소·마감과 서버 재조회를 검증한다.

- [ ] T008 [US1] `apps/web/src/pages/dining/ui/dining-attendance-page.test.tsx`와 `apps/web/stackflow/src/stack.test.tsx`에 신청·수정 초기값, 제출 후 상세 반영, 취소·직접 진입·마감 차단 사례 추가
- [ ] T009 [US1] `apps/web/src/pages/dining/ui/dining-attendance-page.tsx`로 신청·수정 입력을 분리하고 `dining-detail-page.tsx`는 응답 요약·명단·진입 버튼으로 구성
- [ ] T010 [US1] `apps/web/stackflow/src/stack.tsx`와 Activity·DEV 인증 예외에 `/dining/:diningId/attendance`를 등록하고 부모 상세 복귀·생성 Query 재조회와 개발 링크 연결
- [ ] T011 [US1] `specs/029-dining-settlement-ui/validation.md`에 신청·수정·취소·마감·직접 URL 검증과 4A 리뷰 기록

## 4B단계 — US1 회식에서 정산 진입

4B-1 상세 정산 영역과 4B-2 홈 진입 카드는 구현·사용자 리뷰를 마쳤다. 5단계에서 개발 등록 이동만 연결한다. 현황 이동은 미연결이며 정산 목록 API 매핑은 7B에서 구현했다.

선행: 4A API 연결은 백엔드 답변까지 보류한다. 사용자 요청에 따라 계약이 확정된 정산 영역 표시부터 독립적으로 진행한다.
등록·명단 선택·저장은 이 단계에 포함하지 않는다.

목표: 첫 화면 전달. 독립 검증은 회식 다음 날 00시 전후·0·1·2건 표시와 홈→기존 회식 상세 이동이다.
미구현 정산 CTA·카드는 클릭 가능한 링크로 만들지 않는다. 등록은 5단계, 현황은 10단계에 연결한다.

- [x] T012 [US1] `apps/web/src/pages/dining/ui/dining-detail-page.test.tsx`에 정산 0·1·2건·조사만 마감 표시 검증. 자정 경계 계산은 기존 모델 테스트가 담당하며 별도 시계 구독 테스트는 두지 않는다
- [x] T013 [US1] 상세 정산 영역과 홈 배너 개발 미리보기 구현. 운영 홈의 노출 회식 선정·API 연결은 별도 확인. `apps/web/src/pages/dining/ui/dining-detail-page.tsx`와 `apps/web/src/pages/home/ui/home-page.tsx`에 개시 시각에 따른 정산 요약·개발 카드 연결
- [x] T014 [US1] 전용 개발 경로 `/dev/dining-settlement`에서만 읽기 전용 정산 0·1·2건 입력을 페이지 props로 공급하고 `apps/web/src/pages/dev-routes/ui/dev-routes-page.tsx`에 시나리오 연결. 개발용 상태 Provider·가짜 저장소는 추가하지 않는다.
- [ ] T015 [US1] `specs/029-dining-settlement-ui/validation.md`에 정산 개시·운영 미노출·화면 근거와 4B단계 리뷰 기록

## 5단계 — US1 명단 선택

선행: 4B 사용자 리뷰 완료. 사용자 승인으로 Q1~Q3 답변과 독립적으로 진행한다. 독립 검증은 전체 후보 검색·추가·제외·본인 고정이다.

- [x] T016 [US1] `apps/web/src/pages/settlement/ui/settlement-roster.test.tsx`에 단일 조회·검색 중 선택 유지·본인 해제 방지·실패 재시도 사례 추가. 금액 단계에서 명단으로의 초안 복귀는 6단계에서 검증
- [x] T017 [US1] `apps/web/src/pages/settlement/ui/settlement-roster.tsx`와 인접 `.css.ts`에 전체 후보 명단·검색·필터 구현. 단일 후보 응답으로 조회를 연결하고, 생성·수정은 7·11단계에서 연결. ATTENDING 제한 해제는 서버 변경 후 확인
- [x] T018 [US1] `apps/web/stackflow/src/stack.tsx`, `apps/web/stackflow/src/activities/activities.tsx`, `apps/web/stackflow/src/account-boundary.tsx`에 개발용 등록 Activity·직접 진입·부모 복귀와 회식 미리보기의 등록 CTA 연결. 금액 step은 6단계, native 인증은 기존 보호 경계 유지
- [x] T019 [US1] `specs/029-dining-settlement-ui/validation.md`에 명단·탐색 검사와 5단계 리뷰 기록

## 6단계 — US1 금액·계좌·은행 입력

리뷰 단위를 6A(명단 왕복·금액 입력)와 6B(은행·계좌)로 분리한다.
6A는 사용자 리뷰 후 `77cc6e60`으로 커밋했다. 6B는 은행·계좌 입력과 확인 없는 초안 폐기를 구현하고 7A와 함께 `9007c343`으로 커밋했다.
6단계에서 정산 요청 버튼은 비활성이고 저장 성공을 모킹하지 않는다. 증빙·등록은 7단계다.

선행: 5단계 리뷰. 독립 검증은 필수값·수동값·재계산·시트 복귀·확인 없는 이탈이다.

- [x] T020 [US1] `apps/web/src/pages/settlement/ui/settlement-form.test.tsx`에 금액·명단 유효성 검사·입력·재계산·이탈 시나리오와 계좌·예금주 API 길이/문자 제약 추가
- [x] T021 [US1] `apps/web/src/pages/settlement/model/settlement-form.ts`와 `apps/web/src/pages/settlement/ui/settlement-form.tsx`에 TanStack Form·Zod와 소수 표시 구현
- [x] T022 [US1] `apps/web/src/pages/settlement/ui/settlement-bank-sheet.tsx`에 은행 선택, 폼에 확인 없는 초안 폐기 연결
- [x] T023 [US1] `specs/029-dining-settlement-ui/validation.md`에 폼·키보드·뒤로가기 검사와 6단계 리뷰 기록

## 7단계 — US1 증빙·등록 완료

7A(증빙 선택·삭제·미리보기)와 7B(presign·업로드·등록)로 나눠 리뷰한다.
7A는 사용자 리뷰 후 `9007c343`으로 커밋했다. 7B의 업로드·등록·목록 갱신을 구현했으며 사용자 흐름 리뷰를 기다린다.

선행: 6단계 리뷰. 독립 검증은 5장 제한·미리보기 수명·등록 후 상세 반영이다.

- [x] T024 [US1] `apps/web/src/pages/settlement/ui/settlement-proofs.test.tsx`에 JPEG/PNG·10MB·5장 제한, 삭제·업로드 실패·로컬 URL 해제 사례 추가
- [x] T025 [US1] `apps/web/src/pages/settlement/ui/settlement-proofs.tsx`와 인접 스타일에 선택·삭제·미리보기와 생성 presign 계약의 업로드 구현
- [x] T026 [US1] `apps/web/src/pages/settlement/ui/settlement-form.tsx`와 같은 슬라이스 API 훅에 생성 Mutation·pending 제출 차단·실패 초안 보존·Snackbar·상세 복귀·Query 무효화 연결
- [ ] T027 [US1] 등록 전체 흐름 자동 검증과 기록 완료. 실제 브라우저·실기기 검수 및 7단계 최종 리뷰 대기

## 7C단계 — 사진 공통화와 데이터 출처 명명

7B 보완이다. 각 소단계 리뷰 후 다음 소단계로 진행하며 8~12단계는 유지한다.

- [x] T049 정산 목록 제공 여부를 `hasProvidedSettlements`로 명명하고 빈 배열·생략 시 조회 경계를 검증
- [x] T050 체크섬·업로드 Mutation을 shared로 추출하고 팀 출석·정산을 연결. 정산 화면 이탈 시 요청·후속 성공 처리 중단
- [x] T051 7C-1 관련 검사·변경량·검증 제한을 기록하고 사용자 리뷰. 기본값과 같은 retry·일괄 gcTime 제거 후 커밋 승인
- [ ] T052 7C-2 기존 계약을 보존하는 다중 사진 브리지·지원 여부·공통 실행 잠금 구현·자동 검증·사용자 리뷰 완료. 실제 iOS 검수는 7C-3 연결 후 진행
- [ ] T053 7C-3 공통 웹 선택 훅, 정산 남은 장수 선택, 구버전 앱·브라우저 fallback 구현·자동 검증·사용자 리뷰 완료. 실기기 검수 대기
- [ ] T054 7B 등록 전체 흐름 자동 검증 완료. T027 최종 리뷰·실기기 검수는 남아 있으며 사용자 승인으로 8A 진행

## 8단계 — US2 마이페이지·보낼 돈 목록·받을 돈 목록 (P2)

사용자 승인으로 8A 목록 UI를 개발 입력으로 구현한다. 생성자 ID와 현재 회원 ID를 비교하며, Q4 통합 조회·페이지네이션·집계는 8B에서 연결한다.

- [x] T028 [US2] `apps/web/src/pages/settlement/ui/settlement-list-page.test.tsx`에 보낼 돈·받을 돈 분류와 필터 복원 사례 추가
- [x] T029 [US2] `apps/web/src/pages/settlement/ui/settlement-list-page.tsx`와 `apps/web/src/pages/my/ui/my-page.tsx`에 보낼 돈·받을 돈 탭 화면과 각 상태 필터·개발 메뉴 연결
- [x] T030 [US2] `apps/web/stackflow/src/stack.tsx`와 Activity에 목록 typed params·defaultHistory 연결. 송금 상세 연결은 9단계로 이동
- [x] T031 [US2] `specs/029-dining-settlement-ui/validation.md`에 목록·직접 진입 자동 검사 기록 완료, 8A 사용자 리뷰 반영 및 커밋 승인
- [ ] T055 [US2] 8B: Q4 확인 후 실제 통합 조회·페이지네이션·집계와 로그인 회원 연결

## 9단계 — US2 보낼 돈 상세

선행: 8A 리뷰 완료. 사용자 승인으로 8B를 보류하고 진행한다. 완료 날짜 재조회는 Q5 확인 후 연결한다. 독립 검증은 복사·완료·되돌리기이며 계산 테스트를 중복하지 않는다.

- [x] T032 [US2] `apps/web/src/pages/settlement/ui/settlement-send-page.test.tsx`에 복사 실패·완료·되돌리기 취소/확정 사례 추가
- [x] T033 [US2] `apps/web/src/pages/settlement/ui/settlement-send-page.tsx`에 계좌·증빙·확인창, 송금 상태 Mutation·회식별 목록/상세 재조회 구현. 통합 목록 갱신은 8B, 완료 날짜는 Q5 해결 후 연결
- [ ] T034 [US2] `specs/029-dining-settlement-ui/validation.md`에 송금 표시 흐름 검증 기록 완료, 9단계 사용자 리뷰·실기기 시각 검수 대기

## 10단계 — US3 받을 돈 현황 (P3)

선행: 9단계 리뷰. 독립 검증은 일부·전체 완료 입력과 양쪽 진입 경로다.

- [x] T035 [US3] `apps/web/src/pages/settlement/ui/settlement-status-page.test.tsx`에 명단 탭·전체 완료·동일 현황 사례 추가
- [x] T036 [US3] `apps/web/src/pages/settlement/ui/settlement-status-page.tsx`와 Stackflow Activity에 현황·진행률·회식 정산 카드와 마이페이지의 양쪽 진입 연결
- [x] T037 [US3] `specs/029-dining-settlement-ui/validation.md`에 현황·복귀 검사와 10단계 리뷰 기록

## 11단계 — US3 수정

선행: 10단계 리뷰. 독립 검증은 완료자 유무별 잠금과 취소 원본 보존이다.

- [x] T038 [US3] `apps/web/src/pages/settlement/ui/settlement-form.test.tsx`에 수정 잠금·취소·저장 후 완료 유지 사례 추가
- [x] T039 [US3] `apps/web/src/pages/settlement/ui/settlement-form.tsx`와 `apps/web/stackflow/src/stack.tsx`에 서버 원본 초안·수정 경로·금액/명단/계좌 잠금·expectedRevision 충돌 처리·사진 수정·재조회 연결
- [x] T040 [US3] `specs/029-dining-settlement-ui/validation.md`에 수정 흐름과 11단계 리뷰 기록

## 12단계 — 통합·마무리

- [x] T041 `apps/web/stackflow/src/stack.test.tsx`와 `apps/web/stackflow/src/account-boundary.test.tsx`에 직접 진입·복귀·DEV 인증 예외·운영 경계 회귀 추가
- [x] T042 `specs/029-dining-settlement-ui/quickstart.md`의 전체 흐름을 검수하고 작은 화면·테마·접근성·실기기 미실행을 `validation.md`에 구분
- [ ] T043 운영 웹 빌드·개발 fixture 제외·화면 근거 확인 완료. 최종 CI·실기기 검수와 12단계 최종 리뷰는 대기. `specs/029-dining-settlement-ui/validation.md`에 운영 산출물의 fixture 제외·최종 CI·화면 근거와 12단계 리뷰 기록

## 의존성과 구현 전략

0~3단계 완료 → 4A 보류 → 4B 표시·리뷰 완료 → 5 → 6 → 7 (Q1·Q2 답변 후 4A 별도 재개) → 8A UI 리뷰 → 9(Q5 날짜 보류, 사용자 승인) → Q4 확인 후 8B API → 10 → 11 → 12 순서다.
US1 최소 완성은 7단계다. US2·US3는 고정 데이터로 독립 검수할 수 있지만 구현 단계는 순차 리뷰한다.
화면별 스타일은 같은 `ui`의 인접 `.css.ts`, 공개 export는 `pages/settlement/index.ts`에 필요한 것만 추가한다.
US1의 명단 시각 확인과 계산 테스트 검토, US2의 복사·목록 검토, US3의 명단·잠금 검토는
각 단계 안에서 독립적으로 가능하다. 사용자 리뷰 전 다음 단계나 별도 에이전트 구현을 시작하지 않는다.

후보 범위는 현재 기수 회원 전체로 확정했다. 사용자 결정에 따라 후보 API를 cursor 없이 한 번 조회하고 첫 응답을 전체 목록으로 간주해 이름·선택 상태를 프론트에서 필터링한다. 자동 페이지 반복 조회는 구현하지 않는다. 현재 서버는 본인 제외 ATTENDING 최대 20명이라는 임시 제약이 있으며, 백엔드 전체 조회 파라미터가 확정되면 요청을 수정하고 반환 범위·저장 허용 대상을 재검증한다. 초기 선택은 본인만 포함한다. 차수별 참석자 자동 선택은 Q1 답변 후 연결한다.

## 9단계 보완 작업

- [x] T055 정산 네이밍·forEach·SEED 스켈레톤 적용 및 사용자 리뷰.
- [x] T056 공용 클립보드 함수 타입과 환경·지원 확인 함수 추가.
- [x] T057 iOS 복사·expo-clipboard·1.0.9 runtime 반영.
- [ ] T058 브리지·모바일 테스트, 영향받는 타입·lint·포맷·Expo Doctor 검증과 2단계 리뷰.
- [ ] T059 리뷰 후 정산 복사 Mutation 연결 및 브라우저·구버전·새 iOS 빌드 검수. 코드 연결과 자동 테스트 완료, 실기기 붙여넣기·화면 리뷰 대기.
