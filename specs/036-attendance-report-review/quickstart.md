# 확인 시나리오

1. 신규 보고를 열어 유형→사유→제출이 기존처럼 동작하는지 확인한다.
2. 제출한 지각·조퇴 보고를 다시 열어 유형·사유·시각을 확인하고 다시 보고한다.
3. 유형과 사유를 바꾼 뒤 단계 간 이동에서 초안을 유지하고, 닫은 뒤 재진입에서 저장된 원본을 확인한다.
4. 결석, 사유 없음, 시각 없음, 조회 실패·재시도, 제출 실패·재시도와 세션 시작 정각을 확인한다.
5. 화면을 확인하고 닫았을 때 폼 이탈 이벤트가 발생하지 않고 사유 원문이 분석에 전송되지 않는지 확인한다.
6. 브라우저와 iOS·Android WebView의 키보드·스크린 리더·터치·뒤로가기와 Storybook을 확인한다.
7. 회원 3~5명에게 테스트 데이터로 내용 확인·사유 수정 과제를 요청하고 결과를 기록한다.

```sh
mise exec -- pnpm --filter @yapp-plus/web exec vitest run src/pages/home/ui/attendance-report-sheet.test.tsx src/pages/home/model/attendance-report.test.tsx stackflow/src/stack.test.tsx
mise exec -- pnpm --filter @yapp-plus/web typecheck
```
