# 푸시 분석 검증

저장소의 고정 도구 버전으로 루트에서 실행한다.

```sh
pnpm --filter @yapp-plus/app-bridge test tests/notification-open.test.ts
pnpm --filter @yapp-plus/mobile test src/notifications/push-target.test.ts src/notifications/push-notification-state.test.ts src/notifications/notification-runtime.test.ts src/notifications/notification-bridge.test.ts
pnpm --filter @yapp-plus/app-bridge --filter @yapp-plus/mobile typecheck
pnpm --filter @yapp-plus/web test src/shared/lib/analytics/notification.test.ts stackflow/src/notification-navigation.test.tsx src/app/analytics.test.ts src/shared/lib/analytics/privacy.test.ts src/pages/notice-detail/ui/notice-detail-page.test.tsx src/pages/alerts/ui/alerts-page.test.tsx
pnpm --filter @yapp-plus/web typecheck
```

1. 모바일과 브리지에서 구형·신규 유형, 잘못된 필드, 중복 탭, 인증 복원, 계정 변경 및 처리 확인을 검증한다. 허용한 문자열만 전달되어야 한다.
2. 웹에서 실제 목적지, 로딩·오류, 재마운트, 전송 실패를 검증한다. 실패해도 탐색은 유지하고 잘못된 도달은 기록하지 않는다.
3. 분석 쿼리에서 다른 회원·대상, 반복 행동, 두 정산 유형의 연속 오픈, 24시간 경계와 초과를 대조한다.
4. 배포 후 [TestFlight 절차](../../apps/mobile/README.md#알림-기능의-testflight-통합-검증)에 따라 승인된 기기에서 수신 필드와 운영 WebView 이벤트를 확인한다. 원문과 식별자를 기록하지 않는다.
