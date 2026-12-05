# 현재 홈 팀 출석 계약

## 인터페이스

| API                                                  | 사용 목적                                             |
| ---------------------------------------------------- | ----------------------------------------------------- |
| GET /api/sessions/current-week                       | session 존재·type·attendanceStatus·canSubmitTeamPhoto |
| GET /api/sessions/{sessionId}/team-attendance-photos | 현재 사진·selectedMe·표시 이력 식별자                 |
| 기존 team-members·presign·사진 업로드·submit         | 기존 참석자 선택과 제출 흐름 재사용                   |

공유 생성 DTO의 새 계약은 attendanceStatus의 ABSENT·REJECTED, session.canSubmitTeamPhoto:boolean,
photo.selectedMe:boolean이다. 브리지·새 엔드포인트·새 의존성은 추가하지 않는다.

## 조회와 유형 분기

current-week 성공 전에는 사진을 조회하지 않는다. session:null·REGULAR에는 팀 사진을 조회하지 않는다.
REGULAR는 기존 attendanceStatus 기반 코드 출석을 유지하며 canSubmitTeamPhoto:false와 무관하다.

| TEAM 상태             | 사진 조회                | 카드·개인 안내                                        | 제출 행동                               |
| --------------------- | ------------------------ | ----------------------------------------------------- | --------------------------------------- |
| AVAILABLE             | 없음                     | 팀 사진 제출 안내                                     | canSubmitTeamPhoto로 활성·비활성        |
| PENDING_APPROVAL      | 있음                     | 본인 선택 여부와 무관하게 검토 중                     | 제출 동작 없음                          |
| REJECTED              | 있음                     | photo.status=REJECTED이고 selectedMe일 때만 개인 반려 | canSubmitTeamPhoto로 재제출 활성·비활성 |
| CHECKED_IN            | 자동 결과 식별자 확인 시 | 출석 완료, 사진 상태보다 우선                         | 제출 동작 없음                          |
| ABSENT                | 자동 결과 식별자 확인 시 | 결석·운영진 문의, 사진 상태보다 우선                  | 출석 불가                               |
| NOT_OPEN·NOT_ELIGIBLE | 없음                     | 기존 마감·대상 아님                                   | 제출 동작 없음                          |

사진 조회가 정상 photo:null이면 검토 중 상태를 유지하고 개인 반려는 표시하지 않는다.
CHECKED_IN·ABSENT는 정상 null을 결과 식별자로 사용할 수 있다. 조회 실패·403·404를 null로 바꾸지 않는다.
사진 조회 실패 시 자동 팝업은 보류하지만 카드의 서버 상태와 제출 허용 값은 유지한다.
REJECTED와 사진이 불일치하면 개인 반려 안내를 보류하고 사진 재조회 동작을 제공한다.
이 불일치로 서버의 제출 허용 값을 false로 재해석하지 않는다.

## 시트와 버튼

현재 세션의 CHECKED_IN → COMPLETED, ABSENT → ABSENT, 본인 선택 반려 → REJECTED로 변환한다.
반려·결석 사유의 기존 고정 문구는 유지하고 실제 서버 사유는 사용하지 않는다.
반려의 다시 업로드하기는 canSubmitTeamPhoto:true일 때만 활성이다. false이면 재업로드 진입을 제공하지 않고 기존
확인 버튼을 유지한다. 종료된 반려는 기존 모달로 안내하며 새 문의 버튼을 추가하지 않는다. 결석의 기존 문의 동작은 유지한다.
문의 채널: https://pf.kakao.com/_aGxofd . 확인·문의·재제출의 닫기와 이동은 기존 Stackflow 규칙을 따른다.

시트는 현재 세션의 새 결과를 자동으로 안내하며, 이미 본 결과는 자동 반복하지 않는다.
종료 시각은 기존 기한 안내용이며 제출 권한의 근거가 아니다. REGULAR와 null에는 결과 팝업을 열지 않는다.
현재 결과의 화면·이력용 사진 조회는 카드의 사진 Query와 같은 생성 key·validator를 사용한다.

## 제출 경계

홈·결과 모달의 제출 진입 버튼만 canSubmitTeamPhoto로 제어한다. 사진 선택·최종 제출 화면에는
current-week 추가 조회나 TEAM·sessionId·권한 재검사를 넣지 않는다. 최종 권한은 서버가 판단하고 기존 서버 오류 처리로 안내한다.
제출 성공과 후속 조회 실패를 합치지 않는다. 기존 주간·사진·출석 내역 캐시 무효화는 실제 소비자가 있으므로 유지한다.
