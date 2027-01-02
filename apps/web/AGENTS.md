# 웹 앱 작업 지침

루트 [작업 지침](../../AGENTS.md)을 따르고 변경과 관련된 [웹 작업 가이드](../../docs/web-development.md)의
절을 확인합니다.

## 구조와 import

- 화면은 `src/pages/<화면>/ui`에서 시작하고 `stackflow/src/activities`의 Activity로 연결합니다.
  화면 전용 상태·스타일·테스트는 같은 슬라이스에 둡니다.
- 의존성은 `app → pages → features → shared` 방향으로 유지하고 슬라이스 외부에서는 공개
  `index.ts`를 사용합니다. 배치와 예외는 [import와 공개 진입점](../../docs/web-development.md#import와-공개-진입점)을 확인합니다.
- UI·API·WebView는 `@yapp-plus/ui`, `@yapp-plus/api`, `@yapp-plus/app-bridge/web` 공개 API를
  사용합니다. [SEED와 공용 UI 사용](../../docs/web-development.md#seed와-공용-ui-사용)에서 토큰,
  vanilla-extract와 스니펫 배치 기준을 확인합니다.

## 탐색과 WebView

- `stackflow/src/stack.tsx`에서 typed params·URL·부모 흐름을 정의합니다. 선언형 이동은
  `ActivityLink`, 명령형 이동은 typed `useFlow`를 사용합니다.
- 하단 탭의 선택·URL·상태 수명과 일반 Activity 전환은
  [Stackflow 탐색 계약](../../docs/web-development.md#stackflow-탐색-계약)을 따릅니다.
- safe-area·터치·키보드·테마는 브라우저와 WebView 모두 고려합니다. 뒤로가기·swipe·deep link는
  [WebView와 Native 탐색 계약](../../docs/webview-navigation-contract.md)과 화면 정책을 확인합니다.
- 인증 복구나 제품 분석 이벤트를 바꿀 때는
  [오류 복구와 인증 전환](../../docs/web-development.md#오류-복구와-인증-전환)과
  [화면 노출과 사용자 행동 로깅](../../docs/web-development.md#화면-노출과-사용자-행동-로깅)에서 해당 절을 확인합니다.

## 실행과 검증

저장소 루트에서 `mise exec -- node --run dev:web`로 웹 앱을 실행합니다. 관련 테스트와 웹 타입
검사 명령, 환경별 검증 범위는 [브라우저와 WebView 확인](../../docs/web-development.md#브라우저와-webview-확인)을
따릅니다.

WebView나 iOS Simulator에서 변경한 동작을 재현할 때는
[WebView 검증 스킬](../../.agents/skills/webview-qa/SKILL.md)을 사용합니다.
