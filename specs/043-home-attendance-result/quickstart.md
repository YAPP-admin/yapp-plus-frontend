# 검증 절차

1. 저장소 루트에서 아래 명령으로 홈 표시와 기존 복귀 흐름을 확인한다.

   ```sh
   mise exec -- pnpm --filter @yapp-plus/web exec vitest run src/pages/home/ui/weekly-attendance.test.tsx src/pages/home/ui/home-page.test.tsx src/pages/home/ui/attendance-code.test.tsx
   mise exec -- pnpm --filter @yapp-plus/web typecheck
   mise exec -- pnpm --filter @yapp-plus/web storybook
   ```

2. Storybook의 웹/홈 주간 출결에서 세 결과를 작은 화면과 라이트·다크 모드로 확인한다.
   날짜의 접근성 이름과 비활성 버튼을 확인한다.
3. SDK 연결 후에는 필수 키 누락·잘못된 판정 거부, null 허용과 API 타입 검사를 추가로 확인한다.
   iOS WebView에서 코드 출석 후 복귀, 복합 지각, 조퇴 단독, 운영진 결석 정정과 팀 사진 재제출을 검증한다.
