# 검증 절차

고정 도구로 `pnpm --filter @yapp-plus/webhooks test`, `lint`, `typecheck`, `build`를 실행한다.
build는 배포하지 않는 Wrangler dry-run이다. 로컬 Worker에 가짜 secret으로 서명한 이벤트를 보내
저장 후 200, 서명 오류 400, 미설정 5xx와 Queue 소비를 확인한다. 실제 secret은 저장하지 않는다.
운영에서는 YAPP+ 팀의 시험 이슈 생성·수정·트리아지 이동·삭제와 새 댓글 수신, 댓글 수정·삭제 제외를
확인한다. Sentry 두 채널과 혼선이 없고 health의 commit이 배포 SHA와 일치해야 한다.
원격 검증은 사용자 단계 리뷰 후 실행하며 결과는 validation.md에 새 실행·캐시·미실행으로 구분한다.
