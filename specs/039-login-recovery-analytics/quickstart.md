# 검증 안내

의존성을 설치하고 고정된 mise 도구를 사용한다.

- `mise exec -- pnpm --filter @yapp-plus/mobile exec vitest run src/auth/actions.test.ts src/auth/providers.test.ts`
- `mise exec -- pnpm --filter @yapp-plus/web exec vitest run <변경한 인증 테스트>`
- `mise exec -- pnpm --filter @yapp-plus/mobile typecheck`
- `mise exec -- pnpm --filter @yapp-plus/web typecheck`

운영 WebView에서 직접 로그인, 취소, 오류와 다른 수단으로 재시도를 확인한다. 기존 복구 퍼널의 10분 조건과 이벤트 속성을 검토한다. 실제 계정 정보나 오류 원문을 검증 기록에 남기지 않는다.
