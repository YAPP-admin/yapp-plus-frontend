# 실험과 이벤트 계약

## 배정·노출

Flag `attendance-report-review-v1`: `control` 50%, `test` 50%, 적격 회원 전체 참여.
운영 WebView에서 확정된 회원 ID로 배정한다. 테스트 계정은 분석에서 제외한다.
보고 조회·마감·인증 적격성을 확인한다. Flag 미준비·오류는 즉시 기존 화면으로 고정하며,
늦은 결과로 현재 화면을 전환하거나 실험 노출로 세지 않는다. 정상 variant가 준비되고 실제 적격
화면이 활성·전면에 표시될 때 기본 Flag 노출을 기록한다. 실험 설정의 기본 노출 이벤트가
`$feature_flag_called`인지 `$experiment_exposure`인지는 PostHog에서 확인한다.

| 이벤트                                  | 조건                                                        | 추가 속성                                                             |
| --------------------------------------- | ----------------------------------------------------------- | --------------------------------------------------------------------- |
| `attendance_report_experiment_entered`  | 정상 variant의 적격 화면 표시, 진입당 1회                   | 없음                                                                  |
| `attendance_report_content_viewed`      | 저장 유형과 사유 영역이 활성·전면·viewport 교차, 진입당 1회 | 없음                                                                  |
| `attendance_report_review_edit_clicked` | B 조회에서 다시 보고하기 클릭                               | 없음                                                                  |
| `attendance_report_edit_started`        | 최초 값 변경 또는 저장 시도, 진입당 1회                     | 없음                                                                  |
| `attendance_report_flow_closed`         | 사용자의 명시적 닫기                                        | `content_viewed`, `had_value_change`, `submit_attempted`, `last_step` |
| `attendance_report_submitted`           | 생성·수정 API 성공, 기존 계약 유지                          | 실험 문맥 및 `has_changes`는 적격 수정에만 추가                       |
| `attendance_report_edit_failed`         | 실제 수정 요청의 실패                                       | 통제된 `error_type`                                                   |

실험 이벤트 공통 속성은 `experiment_key`, `variant`, `session_id`, 임의 `flow_id`다.
`last_step`은 `entry`, `type`, `reason` 중 실제 단계다. 원문·원문 해시·보고 ID·인증 정보·오류 본문은 금지한다.
fallback 사유는 `uninitialized`, `identity_mismatch`, `flag_error`, `unknown_variant`의 고정 코드로만
수집 가능한 경우 기록하고 회원·실험 정상 노출로 취급하지 않는다.

시트 닫기·플랫폼 뒤로가기는 하나의 종료 경계에서 중복 제거한다. 단계 이동·unmount·성공 후 닫기·백그라운드는
명시적 닫기가 아니다. 제출 중 닫기 차단과 기존 `attendance_report_abandoned`의 폼 기준을 유지하고 조회 닫기에는 발생시키지 않는다.

## 측정

주지표 분모는 `attendance_report_experiment_entered` 흐름 수다. 기본 Flag 노출은 회원 단위로 중복 제거될 수 있어
반복 진입 수의 대용으로 사용하지 않는다. 분자는 같은 `flow_id`에서 내용 노출 후 명시적 닫기가 있고
`had_value_change=false`, `submit_attempted=false`인 흐름이다. 닫기가 없으면 분자에서 제외하고 미확인으로 센다.
반복 흐름은 회원 단위 군집을 반영해 비교하고 분자·분모·고유 회원과 95% 신뢰구간을 함께 표시한다.
내용 표시와 닫기는 이해나 확인 성공을 보장하지 않는다.

보호 지표는 수정 시도 흐름의 성공·실패·명시적 이탈이며 보조 지표는 변경 없는 수정 성공이다.
행동 기록과 별도로 동일 질문의 피드백을 수집한다. 원문·민감정보는 피드백에도 남기지 않는다.

## 운영

8주를 고정 관찰하고 중간에는 장애·데이터 품질만 점검한다. 복수 variant 노출 회원은 비교에서 제외하고 조사한다.
수정 불가·계정 혼선·사유 노출이 발생하면 중단한다. 결과가 부족하면 판단 보류 후 기존 화면을 유지한다.
실험 Draft·공유 지표·실제 노출 이벤트와 회원별 집계의 호환성은 PostHog 접근 복구 후 검증한다.
