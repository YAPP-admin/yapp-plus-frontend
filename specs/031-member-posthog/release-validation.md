# 공동 출시 선행 CI 검증

관련 이슈: #669. 기준: origin/main 6c6edebb. 작업 브랜치: DongjaJ/mobile-release-policy.

- Expo 작업은 DongjaJ/expo-58-tooling의 stash와 gitignored .context/mobile-release-policy-backup에 보존했다. 기존 커밋은 재작성하지 않았다.
- PR별 버전 증가 강제를 제거하고 native 변경·새 IPA 필요·버전 형식·역행 검사를 유지했다. 사용자 요청으로 수동 빌드·Dev OTA의 CI 결과 조회도 제거했다. 해당 workflow는 main의 기존 코드와 동일하며 운영자가 실행 전 CI 성공 여부를 확인한다.
- 사용자 리뷰로 release-gate·release-artifact·record-ipa와 해당 게이트 전용 테스트를 제거했다. 추가했던 OTA용 Actions 조회 권한·repository variables·EAS env:exec·제출 메타데이터도 제거하고 기존 자동 운영·Dev OTA와 수동 빌드·선택 IPA 제출 흐름을 유지했다.
- 별도 릴리스 PR은 필수가 아니다. 최종 기능 PR에서 사용자 표시 버전을 확정할 수 있으며 OTA 수신 호환성은 기존 Expo fingerprint runtime으로 구분한다. 받을 바이너리가 없는 OTA의 사전 게시를 금지하지 않는다.
- 이전 초안의 게이트 테스트 30개·합성 IPA 추출 결과는 제거된 설계의 검증이며 최종 변경의 근거로 사용하지 않는다. 최종 정책 테스트 1개 파일·14개를 새로 실행해 통과했다. Turbo 캐시는 사용하지 않았다.
- 모바일 타입 검사, 변경 코드 린트·포맷, diff 공백 검사와 actionlint 1.7.12·shellcheck 0.11.0이 통과했다. xcode-27은 기존 사용자 runner로 임시 검사 설정에 명시했다. 이전 CI 선택 jq 식의 fixture 8개 검증은 제거된 로직에 대한 결과이므로 최종 정책의 검증에 포함하지 않는다.
- 이번 CI 조회 제거 후에는 workflow 정적 검사·문서 포맷·diff 공백 검사를 다시 실행했다. 정책 코드와 테스트는 바뀌지 않아 기존 14개 테스트·타입 검사를 반복하지 않았다.
- 실제 GitHub CI·IPA 빌드·제출·실기기·OTA 수신은 미실행이다. 전체 check/build는 CI 대상이다. 네이티브 설정·의존성은 변경하지 않아 expo:doctor는 다시 실행하지 않는다.
- 이 선행 수정에서는 앱 버전 1.0.11을 유지한다. 최종 1.0.12 바이너리·PostHog/Expo/Sentry 통합 검증은 후속 단계다. 실제 빌드·배포는 수행하지 않았다.
