# 구현 계획: 현재 홈 팀 출석 처리 단순화

**실제 브랜치**: `DongjaJ/622-team-attendance-result` (후속 base: `DongjaJ/lc632`) · **날짜**: 2026-11-29 · [명세](spec.md)
**상태**: 1단계 리뷰 완료. 사용자 승인으로 [#622](https://github.com/YAPP-admin/yapp-plus-frontend/issues/622)에 연결했다. 사용자가 문서 커밋과 다음 구현 단계를 승인했다.

## 요약

current-week를 먼저 조회하고 session 없음·REGULAR·TEAM을 구분한다. TEAM 내부의 개인 상태는
attendanceStatus, 제출 권한은 canSubmitTeamPhoto, 반려 안내 대상은 사진의 status와 selectedMe를 따른다.
현재 세션 밖의 목록·출석 내역 탐색을 제거하고 표시 이력을 사용자·세션 기준 v2로 새로 기록한다.

```mermaid
flowchart TD
  A["current-week 조회"] --> B{"session 존재"}
  B -->|없음| C["기존 빈 화면"]
  B -->|있음| D{"session.type"}
  D -->|REGULAR| E["기존 정규 출석"]
  D -->|TEAM| F{"attendanceStatus"}
  F -->|AVAILABLE| G["제출 안내"]
  F -->|REJECTED| H["사진 조회 · 본인 선택 반려만 안내"]
  G --> I{"canSubmitTeamPhoto"}
  H --> I
  I -->|true| J["제출·재제출 활성"]
  I -->|false| K["비활성 · 기존 반려 모달 안내"]
  F -->|PENDING_APPROVAL| L["사진 조회 · 검토 중"]
  F -->|CHECKED_IN| M["출석 완료"]
  F -->|ABSENT| N["결석 · 문의"]
  F -->|NOT_OPEN·NOT_ELIGIBLE| O["마감·대상 아님"]
```

## 기술 맥락

- TypeScript·React·Vite·Stackflow 회원 웹과 iOS WebView, 기존 SEED UI를 사용한다.
- Node.js 24.20.0·pnpm 12.3.4, TanStack Query·생성 SDK·Zod·Vitest·Testing Library·MSW를 사용한다.
- 서버 값은 Query가 소유하고 열린 시트·홈 진입 수명만 로컬 상태로 관리한다. 새 의존성·전역 store·polling은 없다.
- 표시 이력은 localStorage와 기존 메모리 대체로 유지한다. 이력 식별자를 얻기 위한 기수 API 호출은 제거한다.
- 변경 범위는 API 계약, 회원 홈, 관련 fixture·테스트다.

## 헌법 확인

조사 HEAD: `137aa5a56ae589a4ff550b249274ba256efef7fa`.
확인한 origin/main: `b1b72410`이며 현재 브랜치가 23개 커밋 뒤다. 조사 시작 시 작업 트리는 깨끗했다.

| 항목        | 조사·설계 후 판정                                                              |
| ----------- | ------------------------------------------------------------------------------ |
| 제품·범위   | 적용: 사용자 확정 사항과 docs/mission.md, 기존 027·030 명세의 변경 부분을 명시 |
| 공용 계약   | 적용: 서버 OpenAPI 재생성, 생성 파일 수동 수정·앱 간 import 금지               |
| 도구·검증   | 적용: 고정 버전·기존 도구, 인접 회귀 테스트·check·build·화면 검증              |
| 데이터·복구 | 적용: v1 미이전·1회 재표시 허용, 자동 팝업 연결을 독립적으로 해제 가능         |
| Git·리뷰    | 적용: #622 연결 승인, 단계별 리뷰, 전체 diff 650줄부터 분리 검토·800줄 미만    |

최신 main의 use-photo-submission.ts, 홈 화면·스타일·정규 출석 변경을 구현 전에 다시 비교한다.
브랜치 병합·전환은 자동 실행하지 않는다. 이 작업과 관련 없는 main 변경을 되돌리지 않는다.

## 구현 구조

- `packages/api`: 고정한 서버 명세로 생성 계약을 갱신한다. 전체 생성 diff에서 무관한 API 변경과 크기를 점검한다.
- `apps/web/src/pages/home`: 현재 세션·사진 Query 공유, 유형 분기, 단일 결과 변환·자동 팝업, v2 표시 이력을 소유한다.
- 사진 선택·최종 제출의 추가 current-week 조회와 권한 검사는 범위에서 제외하고 기존 서버 오류 처리를 유지한다.
- `apps/web/src/features/team-attendance`: 기존 제출 수명·서버 오류·캐시 무효화를 재사용한다.

홈 카드와 결과 훅이 함께 소비하는 current-week Query·검증은 기존 공용 위치인
`apps/web/src/features/team-attendance`의 공개 진입점으로 옮겨 같은 key·validator를 사용한다.
홈은 기존 `current-week-query.ts` 공개 사용처를 갱신한다. 제출 Activity에는 조회를 추가하지 않는다.
사진 Query 옵션은 홈 내부에서 공유하며 생성 key를 다시 만들지 않는다.

## 단계와 의존성

1. 명세·계획·계약·작업 목록을 검토하고 기존 명세에 후속 변경 링크를 붙인다. 단계 리뷰 후 구현한다.
2. 생성 계약 → 공유 조회 경계 → 유형·권한 분기 → 현재 세션 결과·이력 순으로 구현한다.
3. 인접 회귀 테스트·통합 흐름·화면 검증 후 check와 build 결과를 제출한다.

[작업 목록](tasks.md)의 사용자 스토리 구분은 구현 의존성을 나타낸다. 별도 리뷰 없이 단계를 넘어가지 않는다.
기본 구현 리뷰 단위는 하나이며 전체 diff가 650줄에 이르면 분리를 검토한다. 800줄 이상이면
계약 갱신과 그 소비부 호환 수정, 현재 세션 결과 단순화, UI·제출 연결 중 독립 검증 가능한 경계로
PR 구성을 다시 제출한다. 문서·테스트·생성 파일·삭제를 제외하지 않는다.

API·공유 조회 기반까지 구현한 뒤 문서 포함 작업 트리가 650줄을 넘었다. 이 단위를 먼저 리뷰하고,
후속 결과 모달 연결 및 현재 세션 결과 단순화는 별도 PR로 분리한다. 후속 브랜치 생성·commit·push·PR은 별도 승인 후 실행한다.

## 검증·적용·복구

[검증 안내](quickstart.md)를 따르고 새 실행·Turbo 캐시·실패·미실행을 validation.md에 기록한다.
서버 OpenAPI에 새 계약이 공개된 것은 확인했지만 인증된 실서버 동작은 아직 확인하지 않았다.
새 계약을 제공하는 서버 대상으로 검증한 뒤 웹을 배포한다. 구버전 서버 값을 임의 추론하는 fallback은 추가하지 않는다.
문제 발생 시 새 enum·필드의 검증 지원을 남기고 자동 결과 팝업 연결을 해제한다.
v1 기록을 읽거나 삭제하지 않는다. 롤백 시 구버전 이력을 쓰므로 모달이 다시 표시될 수 있다. 배포와 Git 외부 변경은 별도 승인 대상이다.
