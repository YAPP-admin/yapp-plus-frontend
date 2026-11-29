# 1a단계: 운영 자동 배포 중단과 웹 수동 main 배포

## 변경 범위

- CD와 Mobile TestFlight update의 진입 job을 비활성화한다. 기존 구현은 개발 자동화 전환 시 정리한다.
- Deploy Manual은 운영 전용이며 main에서 실행하고 앱만 선택한다. 수동 Preview는 제거했다.
  별도 deploy-preview.yml의 PR 자동 Preview와 기존 결과 코멘트는 이번 변경 대상이 아니다.
- 수동 실행 시점의 github.sha를 checkout한다. 대기 중 main이 이동해도 같은 커밋을 배포한다.
- 사용자 확정에 따라 SHA 입력·main 포함 검사·CI 이력 조회를 제거했다. PR 필수 CI와 main 보호를 전제로 한다.
- all과 개별 앱 실행도 같은 앱의 운영 배포는 동시에 실행하지 않는다.
- 사용자 리뷰에 따라 별도 검증 테스트와 CI 추가 단계를 제거했다. CI는 기존 상태를 유지한다.

## 적용 전과 복구

이 변경은 아직 로컬 작업 트리다. 현재 원격 자동 배포가 중단됐다는 뜻이 아니다.
병합 전에 Vercel Git 연동 자체의 자동 운영 배포 설정과 현재 배포 ID·복구 대상을 확인한다.
기존 진행 중인 CD/OTA 실행도 확인해야 하며 workflow 수정만으로 이미 실행 중인 작업이 취소되지는 않는다.
실제 적용 후 main 병합으로 운영 배포가 생기지 않는지와 수동 실행의 SHA·URL을 확인한다.
수동 workflow 장애 시 배포를 중단하고 검증 로직을 수정한다. 자동 운영 배포를 다시 켜지 않는다.
이미 게시한 웹 장애는 사전 확보한 이전 정상 Vercel 배포로 복구한다.

## 남은 범위

모바일 기존 수동 Build/Submit은 아직 dispatch SHA 방식이다. 1b에서 정확한 SHA 입력과
IPA 메타데이터 검증·수동 OTA를 추가한다. 운영 설치 runtime 1.0.8과 새 runtime을 구분한다.
이번 단위 이후 사용자 리뷰를 받고 1b로 진행한다.

## 검증 결과

- 최종 정책은 웹·어드민 실행 시점 main 배포다. SHA 검사 스크립트·테스트와 CI 추가 단계는 없다.
- 최종 `node --run check` 통과. 포맷 새 실행, lint 7개·typecheck 7개·test 5개 모두 Turbo 캐시 재사용.
- 동기화 후 이전 check에서는 lint·typecheck 각각 4개, test 3개를 새로 실행해 통과했다.
- build는 동기화 전 3개 task 새 실행으로 통과했으며 최종 workflow 단순화 후 재실행하지 않았다.
- actionlint 1.7.12·ShellCheck 0.10.0 통과. 의도된 두 job의 constant false 진단만 제외했다.
- 모바일 설정·의존성 변경이 없어 expo:doctor는 미실행이다. 외부 배포·실기기 검증도 미실행이다.
- 승인된 fast-forward로 origin/main의 137aa5a5까지 동기화했다.
- 현재 원격 main 보호 설정은 없다. PR 필수 CI 강제는 별도 준비가 필요하며 원격 설정은 변경하지 않았다.
