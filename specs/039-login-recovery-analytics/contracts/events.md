# 로그인 분석 계약

| 이벤트                  | 허용 속성                                   | 조건                                                          |
| ----------------------- | ------------------------------------------- | ------------------------------------------------------------- |
| login_started           | method                                      | 유효한 직접 로그인 RPC 시작                                   |
| login_cancelled         | method                                      | 유효한 직접 로그인에서 CANCELLED 응답                         |
| login_failed            | method, error_type, error_code?, retryable? | 실패 안내 표시. 상세 두 속성은 검증된 브리지 ERROR에서만 포함 |
| login_completed         | method, is_new_user                         | 기존 직접 로그인 완료 조건                                    |
| support_contact_clicked | source_screen                               | 기존 문의 링크 클릭                                           |

method는 apple 또는 google이다. error_type은 기존 unavailable, error, unknown을 유지한다. 완료에는 SIGNUP_REQUIRED, REVIEW_REQUIRED, SIGNED_IN이 포함되며 가입 승인이나 홈 진입과 구별한다. 로그인 취소, 복원, 갱신과 중복 요청은 실패에 포함하지 않는다. 오류 원문과 자격 정보는 전송하지 않는다.
