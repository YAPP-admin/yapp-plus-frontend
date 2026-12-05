# 조사와 결정

## 서버 계약

2026-11-29 공개 OpenAPI에서 ABSENT·REJECTED, canSubmitTeamPhoto, selectedMe를 확인했다.
입력은 `.context/team-attendance-openapi.json`에 보관했다.
SHA-256: `5ada0b0575849d91c46ecc0347dd9a2b811c434a52d0bed72332ffa8e66f2040`.
결정: 원본으로 재생성한다. 임시 DTO 확장이나 생성 파일 수정을 사용하지 않는다.

## 현재 세션만 안내

기존 결과 훅은 find7·find8Infinite·find6·find1을 조합하며 기수·과거 결과·재제출 우선순위를 계산한다.
사용자는 Android처럼 현재 홈 세션만 안내하도록 선택했다. 현재 세션이 과거 날짜여도 홈에 선택됐다면 대상이다.
결정: current-week와 해당 사진만 사용한다. 기수 조회를 이력용으로만 남기지 않는다.

## 상태와 권한

결정: session 존재 → type → attendanceStatus 순서로 화면을 선택하고 제출 버튼은 canSubmitTeamPhoto로 제어한다.
REJECTED에서도 true이면 재제출한다. 날짜·AVAILABLE로 제출 권한을 재계산하는 대안은 제거한다.

## 반려 문구

기존 030 명세의 고정 문구를 유지하도록 사용자가 선택했다. 실제 rejectionReason은 표시하지 않는다.
사진의 REJECTED와 selectedMe는 문구 표시 자격에만 사용하고 개인 완료·결석을 추론하지 않는다.

## 저장 이력과 스키마

기존 v1 키는 userId와 generationId를 요구한다. 결정: v2는 userId와 전역 sessionId로 식별하고
기존 v1 기록은 읽거나 이전하지 않는다. 배포 후 이미 본 모달의 1회 재표시는 사용자가 허용했다.
생성 Zod의 int64는 bigint로 변환되지만 SDK DTO는 number다. 공용 Query 경계에서 소비 ID를
안전한 양의 number로 검증해 카드·결과·Activity가 서로 다른 ID 타입을 캐시하지 않게 한다.

## 외부 가이드

계획 조사에서 modern-web-guidance@1.0.0의 forms를 확인했다. 현재 단계는 문서 초안만 작성한다.
제품 코드 구현 전 관련 지침을 다시 적용하며 서버 권한에 의한 비활성화와 폼 입력 검증을 구분한다.
