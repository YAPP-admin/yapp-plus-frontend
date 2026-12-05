# 데이터 모델과 표시 이력

## 현재 세션과 사진

외부 입력은 생성 DTO·Zod를 기준으로 검증한다. current-week는 session:null을 허용하며
sessionId·photoId 등 소비하는 식별자는 안전한 양의 number로 유지한다.
현재 세션이 주간 범위 밖일 수 있다는 서버 계약도 공유 조회 경계에서 수용한다.
주간 범위 밖의 세션을 조회 실패로 만드는 기존 검증은 제거하고 날짜·시각 자체 검증은 유지한다.

홈의 내부 결과는 sessionId·photoId와 ABSENT | COMPLETED | REJECTED를 가진다.
REJECTED에만 canSubmitTeamPhoto와 안내용 종료 시각을 둔다. 과거 세션용 이름·날짜 표시 옵션과
AVAILABLE·EXPIRED·UNAVAILABLE로 권한을 다시 만드는 모델은 제거한다.
서버 rejectionReason은 UI 모델에 복제하지 않는다.

## 표시 이력 v2

키: `yapp-plus:team-attendance:shown:v2:<userId>`.
값: sessionId 문자열을 키로 마지막 `{ photoId: number | null, result }`를 갖는 기존 형태의 JSON.
result는 REJECTED | ABSENT | COMPLETED이며 사용자·세션·사진·결과가 모두 일치해야 이미 본 결과다.

- v2 기록이 있으면 우선한다. v2에 현재 세션이 없을 때만 해당 사용자의 v1 키를 확인한다.
- v1 키는 `yapp-plus:team-attendance:shown:v1:<현재 userId>:<양의 generationId>`에 정확히 맞아야 한다.
- 유효한 v1 기록에서 현재 sessionId 항목만 이전한다. 여러 기록이 같으면 하나로 취급한다.
  기록이 충돌하면 과거의 어느 기록이 최신인지 추측하지 않고 이번 결과를 다시 안내한다.
- 손상된 항목은 무시한다. v1 기록은 삭제하지 않으며 새 표시는 v2에만 쓴다.
- localStorage 접근·열거·쓰기 실패는 계정 수명의 메모리로 대체한다. 이름·사유·URL은 저장하지 않는다.
- 조회 완료만으로 표시 기록을 남기지 않는다. 활성 홈에서 실제 시트 표시 callback이 기록한다.
- 새 사진의 결과는 다시 안내하며, 수동 결과 열기는 자동 표시 이력과 관계없이 허용한다.

## 화면 수명

현재 세션 Query와 사진 Query의 sessionId가 같은 경우만 결합한다. 세션·계정 변경 시 이전 결과를 닫는다.
홈 비활성·계정 변경 후 늦은 응답은 표시하거나 기록하지 않는다. 이전 캐시만으로 자동 시트를 열지 않는다.
기존 시작 이후 안내와 홈 진입당 한 건 정책을 유지한다. 제출 기한 경과 감지용 polling·타이머는 추가하지 않는다.
