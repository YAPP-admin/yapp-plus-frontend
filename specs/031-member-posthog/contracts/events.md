# 이벤트 계약

## 출처와 표기

원문: [이벤트 트래킹 설계](https://app.notion.com/p/yapp-workspace/4212106a0e8480b684ebe0beb6f8c7d6?source=copy_link).
노션 내보내기 대신 사용자가 제공한 2026-11-28 16:56:37·45·51·58 스크린샷 4장을 확인했다. 원문 우선순위는 P0 14개·P1 17개·P2 9개다.
아래는 원문 이름·속성·트리거를 옮기고 별도로 합의된 수정·누락을 명시한 계약이다. S=string, N=number, B=boolean, 없음=사용자 정의 속성 없음.
원문 중 `대상`은 33개, `보류`는 미구현·서버 책임 7개다. [YAP-159](https://linear.app/yappplus/issue/YAP-159)에서 추가한 3개와 사전보고의 실제 허용 속성은 아래 사전보고 수집 경계를 따른다.

## P0 — 14개

| 이벤트                      | 원문 속성                                                                                                                                                     | 원문 발생 조건                 | 적용                                                |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ | --------------------------------------------------- |
| login_completed             | method:S, is_new_user:B                                                                                                                                       | 소셜 인증 완료 후 앱 토큰 발급 | 대상: 아래 합의한 서버 인증 결과 수신 기준으로 정정 |
| signup_step_completed       | step:S                                                                                                                                                        | 각 단계에서 다음 탭 성공       | 대상                                                |
| signup_requested            | 없음                                                                                                                                                          | 승인 대기 화면 최초 진입       | 대상: 이번 가입 제출 성공만                         |
| signup_approved             | wait_minutes:N                                                                                                                                                | 관리자 승인 처리               | 보류: 서버·관리자                                   |
| attendance_submitted        | session_id:S, is_success:B, attempt_count:N, minutes_from_start:N                                                                                             | 코드 제출 응답 수신            | 대상                                                |
| attendance_closed           | session_id:S, session_type:S, result:S, was_reported:B                                                                                                        | 세션 출석 마감 배치            | 보류: 서버                                          |
| team_cert_submitted         | session_id:S, team_id:S, tagged_member_count:N, team_size:N, minutes_from_start:N, is_resubmission:B                                                          | 업로드 성공 응답               | 대상                                                |
| team_cert_reviewed          | session_id:S, team_id:S, result:S, reject_reason_code:S, review_minutes:N                                                                                     | 관리자 승인·반려·결석 처리     | 보류: 서버·관리자                                   |
| attendance_report_submitted | session_id:S, report_type:S, days_before_session:N, is_before_deadline:B, reason_length:N                                                                     | 제출 성공 응답                 | 대상: report_types 배열로 변경 확정                 |
| notice_read_confirmed       | notice_id:S, category:S, hours_since_posted:N, read_seconds:N, scrolled_to_bottom:B                                                                           | 확인 버튼 탭                   | 대상                                                |
| settlement_created          | settlement_id:S, dining_id:S, participant_count:N, per_person_amount:N, is_amount_edited:B, proof_photo_count:N, roster_added_count:N, roster_removed_count:N | 등록 성공 응답                 | 대상: 정산 구현 확인                                |
| settlement_list_viewed      | entry:S, pending_count:N, pending_amount:N                                                                                                                    | 보낼 금액 화면 노출            | 대상: 정산 구현 확인                                |
| settlement_marked_paid      | settlement_id:S, hours_since_created:N                                                                                                                        | 송금 완료 탭 성공              | 대상: 정산 구현 확인                                |
| dining_rsvp_submitted       | dining_id:S, response:S, is_edit:B, hours_before_close:N?                                                                                                     | 제출 성공 응답                 | 대상: 단일 응답으로 변경                            |

## P1 — 17개

| 이벤트                      | 원문 속성                                                                    | 원문 발생 조건                | 적용                                |
| --------------------------- | ---------------------------------------------------------------------------- | ----------------------------- | ----------------------------------- |
| login_failed                | method:S, error_type:S                                                       | 로그인 에러 팝업 노출         | 대상: 취소 제외                     |
| support_contact_clicked     | source_screen:S                                                              | 운영진 문의 버튼 탭           | 대상                                |
| attendance_code_opened      | session_id:S, minutes_from_start:N                                           | 출석 코드 시트 노출           | 대상                                |
| team_cert_started           | session_id:S, team_id:S                                                      | 인증 안내에서 업로드 버튼 탭  | 대상                                |
| team_cert_upload_failed     | error_type:S, file_size_mb:N                                                 | 실패 토스트·팝업 노출         | 대상                                |
| attendance_report_started   | session_id:S, entry:S, days_before_session:N                                 | 출결 보고 미리하기 탭         | 대상                                |
| attendance_report_abandoned | report_type:S, step:S                                                        | 미제출 상태에서 시트 닫기     | 대상: report_types 배열로 변경 확정 |
| notice_opened               | notice_id:S, category:S, source:S, hours_since_posted:N                      | 공지 상세 노출                | 대상                                |
| settlement_create_started   | dining_id:S, existing_settlement_count:N                                     | 정산 입력 화면 노출           | 대상: 정산 구현 확인                |
| settlement_account_copied   | settlement_id:S                                                              | 계좌 복사 버튼 탭             | 대상: 정산 구현 확인                |
| settlement_status_viewed    | settlement_id:S, paid_ratio:N                                                | 내 정산 현황 화면 노출        | 대상: 정산 구현 확인                |
| dining_viewed               | dining_id:S, survey_status:S, source:S?, has_responded:B, can_respond:B      | 회식 상세 노출                | 대상                                |
| home_viewed                 | session_state:S, session_type:S, days_to_session:N                           | 홈 노출·앱 전면 복귀          | 대상                                |
| notification_opened         | notification_id:S, notification_type:S, channel:S, minutes_since_sent:N      | 알림 목록 항목 클릭·푸시 열기 | 대상                                |
| my_attendance_viewed        | total_score:N, absence_count:N, is_warning:B                                 | 출석 내역 화면 노출           | 대상                                |
| account_deleted             | days_since_signup:N                                                          | 탈퇴 완료                     | 대상                                |
| study_cert_posted           | study_id:S, week_index:N, photo_count:N, text_length:N, is_first_this_week:B | 등록 성공 응답                | 보류: 미구현                        |

## P2 — 9개

| 이벤트                   | 원문 속성                               | 원문 발생 조건       | 적용                                           |
| ------------------------ | --------------------------------------- | -------------------- | ---------------------------------------------- |
| notice_link_clicked      | notice_id:S, link_type:S                | 공지 내 외부 링크 탭 | 대상                                           |
| settlement_edited        | settlement_id:S, edited_fields:S        | 수정 저장            | 대상: 정산 구현 확인                           |
| settlement_paid_reverted | settlement_id:S, seconds_since_marked:N | 되돌리기 탭          | 대상: 정산 구현 확인                           |
| schedule_tab_viewed      | 없음                                    | 일정 탭 노출         | 대상: 현재 실제 일정 화면 기준                 |
| attendance_rules_viewed  | source:S                                | 출석 규칙 노출       | 대상: 실제 규칙 콘텐츠만                       |
| logged_out               | 없음                                    | 로그아웃 확인        | 대상: 확인 클릭, reset은 실제 로그아웃 완료 후 |
| study_viewed             | study_id:S, is_member:B                 | 소모임 상세 노출     | 보류: 미구현                                   |
| study_cert_liked         | study_id:S, post_id:S, is_member:B      | 좋아요 탭, 취소 제외 | 보류: 미구현                                   |
| study_comment_posted     | study_id:S, post_id:S, is_post_author:B | 댓글 등록 성공       | 보류: 미구현                                   |

## 확정한 발생·변환 규칙

- login_completed: 직접 signIn의 유효한 서버 결과 수신 시 1회. SIGNUP_REQUIRED는 is_new_user=true, REVIEW_REQUIRED·SIGNED_IN은 false다. method는 google/apple. 소셜 SDK 성공만으로 기록하지 않으며 취소·실패·복원·갱신·가입 정보 후속 제출은 제외한다.
- signup_step_completed: step은 name/phone. 해당 단계 검증 후 다음 단계 또는 성공 결과로 전환할 때 기록한다. 마지막 제출 실패는 완료가 아니다. 회원이 이전 단계로 돌아갔다 다시 완료한 실제 행동은 별도 기록한다.
- login_failed.error_type은 unavailable/error/unknown으로 제한한다. 복원 오류의 초기 화면은 직접 로그인 시도가 아니므로 제외한다.
- support_contact_clicked.source_screen은 실제 링크가 있는 login/login_error다. 승인 대기 화면에 새 문의 UI를 만들지 않는다.
- signup_requested: 이번 가입 제출 성공으로 첫 승인 대기 진입 시 1회. 기존 대기 회원의 재로그인·재조회·화면 재방문은 제외한다.
- attendance_submitted: 같은 시트의 실제 서버 제출 시작마다 attempt_count를 1부터 증가시킨다. 코드 제출 성공·오류 응답에서 is_success를 기록한다. 로컬 검증·위치 실패는 제외하고 응답 없는 네트워크 오류는 서버 결과로 추정하지 않는다.
- team_cert_submitted: 선택한 참가자 수·조회된 팀 인원 수·기존 인증 유무로 속성을 계산한다. 재시도·재조회는 성공 기록을 추가하지 않는다.
- team_cert_upload_failed·login_failed: 실제 실패 안내를 표시할 때 통제된 오류 분류를 사용한다. raw Error.message·서버 본문·파일 경로를 속성으로 보내지 않는다. 파일 크기는 알 때만 바이트/1,000,000으로 기록한다.
- notice_read_confirmed는 확인 클릭 기준이다. 읽기 시간은 전면의 활성 구간만 초 단위로 누적하며 본문 끝 노출을 boolean으로 기록한다.
- 진입 경로는 실제 호출 지점에서 전달한다. source·entry·source_screen은 고정된 화면 식별자만 허용하며 URL·문구를 보내지 않는다. 경로를 알 수 없으면 생략한다.
- API가 제공한 category·session_type·notification_type·survey_status는 검증된 코드값을 사용한다. 준비 중 화면·로딩·실패를 성공 노출로 대신 기록하지 않는다.
- minutes_from_start=(행동 시각-세션 시작 시각)/60,000이며 시작 전에는 음수다. 날짜 차이는 한국 시간의 달력 날짜 간 차이로 계산한다. 경고 여부는 기존 화면의 absence_count>=10 판정을 재사용한다.
- home_viewed는 활성 구간당 1회이며 화면 복귀·앱 전면 복귀를 포함한다. session_state는 기존 홈 표시 상태, session_type·days_to_session은 실제 세션이 있을 때만 보낸다.
- account_deleted는 탈퇴 성공 후 식별 초기화 전에 기록한다. 분석 전송 실패로 탈퇴 완료를 막지 않는다.

## 알림 경로와 중복

- channel=in_app: 실제 알림 목록의 클릭 가능한 항목을 누를 때 기록한다. id를 notification_id로, 검증한 type을 notification_type으로 전달한다. 추적을 위해 비활성 항목에 새 탐색 동작을 만들지 않는다.
- channel=push: 인증·탐색 준비 후 현재 요청을 처리할 때 1회 기록한다. 목적 화면이 이미 열려 있어도 실제 푸시 열기는 기록한다.
- eventId는 native 프로세스에서 생성하는 notification-open-N 요청 번호다. 같은 요청의 재렌더·acknowledge 재시도만 중복 제거하고 PostHog 이벤트 ID나 영구 중복 키로 전송·저장하지 않는다.
- notification_id는 서버의 알림 항목 ID다. 현재 브리지에는 없으므로 push에서는 생략한다. postPushDeliveryId·FCM message ID도 대신 사용하지 않는다.
- 푸시로 연 뒤 같은 알림 목록을 누르면 두 실제 행동으로 기록한다. 앱 재시작 사이의 완전한 exactly-once 보장은 하지 않는다.

## 누락 속성과 필요한 보완

| 속성                                                   | 이번 처리             | 필요한 보완                                        |
| ------------------------------------------------------ | --------------------- | -------------------------------------------------- |
| notice_opened/notice_read_confirmed.hours_since_posted | 생략                  | 날짜만 있는 createdDate 대신 정확한 게시 시각      |
| notification_opened.minutes_since_sent                 | 생략                  | 날짜만 있는 sentDate 대신 정확한 발송 시각         |
| push의 notification_id·notification_type               | 생략                  | 검증된 실제 알림 ID·종류의 브리지 전달             |
| account_deleted.days_since_signup                      | 생략                  | 실제 가입일                                        |
| attendance_report_submitted.is_before_deadline         | 생략                  | 제출 가능 마감과 감점 적용 기준을 구분한 분석 정의 |
| team_cert_upload_failed.file_size_mb                   | 크기 미확보 시 생략   | 업로드 전 파일 바이트 수                           |
| 기타 출처·세션 관련 값                                 | 실제 값이 없으면 생략 | 해당 탐색 경로·세션 데이터                         |

## 최신 main 반영 계약

원문은 단일 report_type:S지만 최신 main은 LATE·EARLY_LEAVE 복수 선택, ABSENT 단독 선택과 기존 보고 수정이 가능하다.
사용자 확인에 따라 submitted·abandoned의 report_type을 report_types:string[]로 변경하고, 선택 순서와 무관하게 LATE, EARLY_LEAVE, ABSENT 순서의 중복 없는 코드 배열로 보낸다.
유형별로 이벤트를 여러 번 만들지 않아 제출 1회의 의미를 유지한다. 예를 들어 지각·조퇴 동시 제출은 report_types=["LATE", "EARLY_LEAVE"]인 이벤트 한 건이다. 위 표의 원문 속성은 출처 보존용이며 실제 구현에서는 report_type을 함께 보내지 않는다.
is_edit는 폼 초기화 시 기존 reportId가 있으면 true, 없으면 false다. 홈 클릭 시점에는 현재 보고를 조회하지 않으므로 started의 is_edit는 생략한다. 오래된 캐시로 추측하거나 분석을 위해 추가 조회하지 않는다.

## 정산 화면 구현 반영

정산 8개를 기존 보류에서 구현 대상으로 전환한다. 이벤트 이름을 미리 정의하되 준비·실패·fixture 화면을 실제 행동으로 전송하지 않는다. 계좌번호·예금주·참가자 이름·사진 URL·수정 원문은 보내지 않는다.

| 이벤트                    | 연결 지점과 조건                                           | 속성 처리                                                                                                                                            |
| ------------------------- | ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| settlement_create_started | settlement-create-page의 실제 입력 화면이 준비된 활성 진입 | dining_id는 afterpartyId. existing_settlement_count는 전체 건수가 확인될 때만 전달                                                                   |
| settlement_created        | use-settlement-submission의 create 성공 응답 검증 직후     | 응답 settlementId를 보존하고 제출 값에서 인원·금액·사진 수를 계산. 최초 명단·자동 계산 금액과 비교할 수 있을 때만 추가/제외 수와 금액 수정 여부 전달 |
| settlement_edited         | 같은 hook의 update 성공 직후                               | edited_fields:S는 기존 값과 비교한 고정 필드명 목록을 쉼표로 연결. 값·이름·계좌 원문은 제외                                                          |
| settlement_list_viewed    | settlement-send-page의 실제 보낼 금액 화면 활성 노출       | 페이지 일부만 조회했으면 pending_count/pending_amount 생략. 로드한 일부 합계를 전체 값으로 사용하지 않음                                             |
| settlement_marked_paid    | use-settlement-send의 paymentMutation PAID 성공            | 실제 settlement_id. 정확한 생성 시각이 없으면 hours_since_created 생략                                                                               |
| settlement_paid_reverted  | settlement-send-card의 되돌리기 확인 클릭                  | 원문의 클릭 기준 유지. 서버 성공과 혼동하지 않음. 원래 송금 완료 시각이 없으면 seconds_since_marked 생략                                             |
| settlement_account_copied | settlement-send-card의 계좌 복사 클릭                      | 원문의 클릭 기준 유지, settlement_id만 전달. 클립보드 원문 제외                                                                                      |
| settlement_status_viewed  | settlement-status-content의 서버 요약이 준비된 활성 노출   | paid_ratio는 paidCount/debtorCount, 분모가 0이면 생략. 페이지에 불러온 명단 수로 계산하지 않음                                                       |

조회 이벤트는 활성 구간당 1회이며 재조회·페이지 추가 로드로 중복 기록하지 않는다. 수정 필드의 고정 이름과 최초 비교 기준은 구현 시 실제 폼 계약에 맞춰 명시한다. 소모임 4개와 서버·관리자 책임 3개는 보류를 유지한다.

## 사전보고 수집 경계 (YAP-159)

시트가 추가하는 이벤트는 reviewed·form_viewed·step_completed 세 가지다. 아래는 앱에서 직접 구성할 수 있는 속성의 전체 목록이다. `?`는 확인할 수 없으면 생략하는 값이다.

| 이벤트                           | 발생 조건                          | 허용 속성                                                                          |
| -------------------------------- | ---------------------------------- | ---------------------------------------------------------------------------------- |
| attendance_report_started        | 홈 카드 클릭                       | entry=home, session_id?:S, days_before_session?:N                                  |
| attendance_report_reviewed       | 기존 보고 요약 노출                | session_id:S                                                                       |
| attendance_report_form_viewed    | 신규 또는 수정 폼 노출             | session_id:S, is_edit:B                                                            |
| attendance_report_step_completed | 유형 검증 성공 후 사유 단계로 이동 | session_id:S, is_edit:B, step=type                                                 |
| attendance_report_submitted      | 생성·수정 요청 성공                | session_id:S, is_edit:B, days_before_session?:N, report_types:S[], reason_length:N |
| attendance_report_abandoned      | 미제출 폼 직접 닫기                | session_id:S, is_edit:B, step=type 또는 reason, report_types?:S[]                  |

- 홈을 거치지 않은 진입에는 started를 만들지 않는다. 조회·폼 노출은 보고 가능한 시트가 열려 있고 앱이 전면일 때만 기록한다. 로딩·오류·세션 없음·마감 안내는 제외한다.
- 세 가지 추가 이벤트는 시트 한 번에 각각 최대 1건이다. 조회로 돌아가 수정 폼을 다시 열거나 사유 단계로 다시 이동해도 추가하지 않는다.
- 제출은 요청 시작 시점의 속성을 사용하고, 성공 시 동일 회원인지 확인한다. 사유는 제출 성공에만 원문의 유니코드 코드포인트 수를 보낸다. 사유 원문과 보고 ID는 모든 이벤트에서 제외한다.
- 이탈 시 선택한 유형이 없으면 report_types를 생략한다. 조회 화면 닫기·이전 단계 이동·백그라운드 전환·컴포넌트 해제·제출 중·성공 후 닫기는 이탈이 아니다. 실패 후 폼을 직접 닫으면 이탈이다.

## 팀 인증 수집 경계

- team_cert_started는 안내 시트의 앨범 선택·촬영 버튼마다 기록한다. 사진 선택 취소는 실패로 기록하지 않는다. session_id는 현재 진입 값, team_id는 해당 세션의 조회 캐시가 있을 때만 전달한다.
- team_cert_submitted는 서버 접수 결과를 검증한 성공 콜백에서 기록한다. 선택 인원·팀 인원과 세션 ID·팀 ID는 제출 입력에서 가져오고, 제출 직전 조회 캐시의 이전 사진 유무와 같은 세션의 시작 시각을 사용한다. 캐시가 없으면 is_resubmission·minutes_from_start를 생략한다. 분석을 위한 추가 API 요청은 하지 않는다.
- 사진 준비 실패는 브리지의 고정 오류 코드를 소문자로 전달한다. 분류할 수 없는 예외는 unknown, 부분 처리 실패 안내는 processing_failed다. 제출 실패는 기존 SubmissionError의 offline/failed/unknown을 사용한다. 서버 접수 결과 불명은 성공으로 기록하지 않는다.
- 파일 크기는 제출 시점에만 알 수 있으므로 제출 실패에서 바이트/1,000,000으로 전달한다. 사진 선택·준비 실패에서는 생략한다. 사진·파일명·URL·회원 명단·오류 원문은 전달하지 않는다.
- 제출 결과는 기존 화면 수명과 AbortSignal을 따른다. 화면 이탈·계정 전환으로 폼이 해제된 뒤의 콜백과 취소된 요청은 수집하지 않는다. 분석용 effect·state·ref는 추가하지 않는다.

## 공지 상세 수집 경계

- notice_opened는 조회가 준비된 상세의 첫 활성·전면 노출에서 1회 기록한다. 같은 상세의 재조회·백그라운드 복귀는 추가하지 않고, 상세를 새로 열면 새 노출로 기록한다. 확인되지 않은 source와 정확한 게시 시각이 필요한 hours_since_posted는 생략한다.
- notice_read_confirmed는 활성 확인 버튼 클릭 기준이다. read_seconds는 상세 준비 이후 활성 화면·전면 구간을 performance.now()로 누적한다. 저장 실패 뒤 사용자가 다시 누르면 별도 클릭으로 기록한다.
- scrolled_to_bottom은 본문·첨부 뒤 확인 영역이 전면에서 한 번이라도 교차 노출됐는지다. 짧은 공지는 스크롤 없이도 true가 될 수 있다. IntersectionObserver를 사용할 수 없으면 속성을 생략한다.
- notice_link_clicked.link_type은 content(본문의 실제 HTTP(S) 링크) 또는 submission(제출 안내 링크)이다. 일반·키보드·가운데 버튼 클릭을 기록하고 우클릭은 제외한다. URL·링크 문구·본문은 전송하지 않는다.
- 공지 ID·계정 세션이 바뀌면 누적값을 폐기한다. 숨겨진 화면과 앱 백그라운드 시간은 제외하며 DOM 해제 시 구독과 observer를 정리한다.

## 홈 노출 수집 경계

- home_viewed는 현재 주 세션 조회가 준비된 홈의 최초 활성·전면 노출, 다른 화면·탭에서 복귀, 앱 전면 복귀마다 1회 기록한다. 로딩·조회 실패·준비 안내와 정적 시연 전용 카드는 기록하지 않는다.
- session_state는 서버 attendanceStatus 코드이며 세션이 없으면 NO_SESSION이다. session_type은 실제 세션의 REGULAR/TEAM 코드다. days_to_session은 행동 시점의 한국 달력 날짜와 세션 date의 차이로, 지난 세션은 음수다.
- 동일 활성 구간의 조회 갱신은 추가 노출로 세지 않는다. 갱신된 세션은 다음 실제 복귀 이벤트에서 사용한다. 별도 API 요청·React state 없이 준비된 홈의 활성 상태에 따라 useEffect에서 전면 구독을 관리한다. useEffectEvent로 최신 세션을 읽어 조회 갱신 때문에 구독을 재연결하지 않는다.

## 기타 조회 수집 경계

- dining_viewed는 실제 회식 상세 응답이 준비된 활성·전면 구간마다 기록한다. dining_id는 afterpartyId, survey_status는 서버의 state(OPEN/CLOSED/ENDED)다. 출처와 응답 상태는 아래 뒤풀이 계약을 따른다.
- my_attendance_viewed는 출석 내역 화면의 점수·경고 조회가 available일 때 기록한다. 마이페이지 요약 카드는 대상이 아니다. total_score·absence_count는 서버 점수 응답, is_warning은 기존 absentCount>=10 판정을 사용한다. 점수 미제공·오류는 이벤트로 대신하지 않는다.
- schedule_tab_viewed는 일정 조회가 준비된 활성·전면 구간마다 기록한다. 정상 빈 목록은 포함하고 준비 안내·로딩·오류는 제외한다.
- attendance_rules_viewed는 마이페이지의 실제 규칙 Dialog가 열릴 때 source=my로 기록한다. 닫기는 기록하지 않는다.
- 홈·회식·출석 내역·일정은 공용 useScreenExposure에서 활성·전면 구독과 해제를 관리한다. useEffectEvent로 최신 속성을 읽고, ref로 동일 활성 구간의 재조회를 중복 집계하지 않는다. 분석용 React state는 추가하지 않는다.

## 정산 노출 수집 경계

- settlement_create_started는 후보 명단·본인 프로필·기수 조회가 모두 성공한 생성 폼의 최초 활성·전면 노출에 한 번 기록한다. 최초 실패 후 복구는 포함하고 같은 초안의 단계 변경·재조회·오류 복구·전면 복귀는 제외한다. 기존 정산 전체 건수는 이 화면에서 조회하지 않아 existing_settlement_count를 생략한다.
- settlement_list_viewed는 회식별 보낼 금액 화면이 준비된 활성·전면 구간마다 기록한다. pending_count·pending_amount는 해당 회식의 전체 정산 페이지를 읽고 모든 송금 상세 조회가 성공했을 때만 미송금 건수·합계로 전달한다. 페이지가 남으면 속성을 생략한다. entry는 실제 진입 경로가 전달되지 않아 생략한다.
- settlement_status_viewed는 서버 요약·회식 조회가 준비되면 기록한다. paid_ratio는 paidCount/debtorCount이며 분모 0은 생략한다. 명단 필터·페이지 로드·재조회는 새 노출이 아니다.
- 조회 화면은 useScreenExposure를 재사용하고 작성 화면은 초안별로 활성·전면 노출을 확인한다. 오류·준비 화면·로딩을 정상 노출로 기록하지 않고 계좌·이름·사진·명단 원문은 전달하지 않는다.

## 정산 작성 진행과 실패

- settlement_edit_started는 정산 상세 조회와 검증이 끝난 수정 폼의 최초 활성·전면 노출에 한 번 기록한다. dining_id와 settlement_id를 문자열로 전송한다. 단계 이동·후보 조회 오류 복구·전면 복귀는 추가 기록하지 않는다.

[YAP-160](https://linear.app/yappplus/issue/YAP-160)의 네 이벤트에는 검증한 dining_id:S와 is_edit:B를 공통으로 보낸다.

| 이벤트                         | 추가 속성                   | 조건                                                                                                                   |
| ------------------------------ | --------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| settlement_roster_confirmed    | participant_count:N         | 유효한 명단에서 다음·선택 완료를 누를 때마다 정산자를 포함한 인원 기록                                                 |
| settlement_proof_upload_failed | photo_count:N, error_type:S | 이번에 새로 업로드하려던 사진 수와 checksum_failed, presign_failed, upload_failed 중 하나                              |
| settlement_submit_failed       | error_type:S                | 저장 결과에 따라 conflict(409), client_error(그 외 4xx), server_error(5xx), invalid_response(응답 검증 실패), unknown  |
| settlement_create_abandoned    | step:S                      | 준비된 미저장 화면에서 뒤로 나갈 때 한 번. 생성은 roster → amount, 수정은 amount → roster 순으로 가장 멀리 진행한 단계 |

단계 이동·단순 화면 해제·백그라운드·저장 후 복귀는 이탈에서 제외한다. 요청 취소·입력 오류·후속 재조회는 제출 실패에서 제외한다.
검색어·명단·계좌·사진·오류 원문은 보내지 않는다.

## 정산 저장 수집 경계

- settlement_created·settlement_edited는 생성·수정 응답의 settlementId 검증과 요청 취소 확인 이후, 후속 캐시 무효화 전에 기록한다. 업로드 실패·저장 거절·결과 불명·화면 이탈 후 응답은 기록하지 않는다.
- participant_count는 송금 대상 recipientUserIds 수+정산자 1명이며 per_person_amount는 실제 제출 청구액, proof_photo_count는 제출 증빙 ID 수다. is_amount_edited는 기존 폼의 총액/정산자 포함 인원 기본 청구액 계산과 비교한다.
- 생성 폼은 기본 선택 명단이 없어 roster_added_count·roster_removed_count의 비교 기준을 확보하지 못하므로 생략한다. 명단 원문은 보내지 않는다.
- 수정의 edited_fields는 편집 시작 시 고정한 원본과 실제 전송 본문을 비교한 bank,accountNumber,accountHolder,totalAmount,perPersonAmount,recipientUserIds,imageIds 중 변경된 이름을 이 순서로 쉼표 연결한다. 명단·증빙 순서만 바뀌면 변경으로 보지 않는다. 변경 없음은 빈 문자열이며 원본이 없는 호출에서는 속성을 생략한다.
- 계좌·예금주·사진·참가자 ID는 로컬 비교에만 사용하고 이벤트에는 실제 정산 ID와 허용 수치·필드 이름만 전달한다.

## 정산 송금 행동 수집 경계

- settlement_marked_paid는 정산 카드의 PAID 변경 요청 성공 콜백에서 기록한다. 클릭·실패·재조회는 성공으로 기록하지 않는다. 기존 호출별 mutation 콜백이 화면 해제 후 실행되지 않는 수명을 사용한다.
- hours_since_created는 조회된 서버 createdAt이 있을 때 행동 시각과의 차이/3,600,000이다. 날짜를 추정하지 않으며 없으면 생략한다.
- settlement_paid_reverted는 되돌리기 Dialog의 최종 확인 클릭마다 기록한다. Dialog 열기·취소·UNPAID 성공 응답에는 추가 기록하지 않는다. 과거 송금 완료 시각은 없어 seconds_since_marked를 생략한다.
- settlement_account_copied는 복사 버튼 클릭마다 기록한다. 복사 실패도 원문 기준인 클릭에 포함하며 성공 알림·재렌더에는 추가 기록하지 않는다.
- 세 이벤트에는 실제 settlement_id와 확인 가능한 시간 차이만 전달한다. 계좌·예금주·사진·클립보드 원문은 보내지 않는다. 새 분석용 state·ref·effect·useCallback은 추가하지 않는다.

## 뒤풀이 전환 (YAP-157)

- `dining_banner_viewed`는 홈 활성·전면 구간에 실제 보인 배너마다 한 번, `dining_banner_clicked`는 실제 링크 클릭마다 기록한다. 허용 속성은 문자열 `dining_id`와 선택적 `has_responded`뿐이다.
- 목록과 상세의 본인 응답이 UNANSWERED면 false, ATTENDING·NOT_ATTENDING이면 true다. 목록에서 확인할 수 없으면 속성을 생략한다.
- `dining_viewed`의 source는 실제 링크에서 전달한 home_banner·community_list만 허용한다. can_respond는 OPEN이고 마감 전이며 정산 화면이 아니면 true다.
- `dining_rsvp_submitted`는 같은 계정의 저장 성공마다 요청한 ATTENDING·NOT_ATTENDING 중 하나와 기존 응답 유무(is_edit)를 보낸다. hours_before_close는 (마감 시각 − 서버 응답 시각)의 시간 단위 차이며 시각이 없으면 생략한다.
