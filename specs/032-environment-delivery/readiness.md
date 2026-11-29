# 0단계 준비 상태와 증거

**확인일**: 2026-11-28 | **이슈**: [#512](https://github.com/YAPP-admin/yapp-plus-frontend/issues/512)
상태를 확인됨·미준비·미확인으로 구분한다. 조회 성공은 변경 권한이나 배포 성공을 보장하지 않는다.

## 사용자 확인

- 기존 공개 앱은 **1.0.8, build 22**다. 사용자 표기 1.08은 해당 빌드 소스 버전과 맞춰 표기했다.
- Dev Apple 앱은 아직 준비하지 않았다. 개발용 Firebase 프로젝트는 있으나 iOS 앱 등록은 하지 않았다.
- 2026-11-29 사용자가 프론트엔드 Cloudflare 준비 완료와 다음 단계 진행을 확인했다.
  계정 ID·실제 배포 권한·workers.dev 주소는 아직 직접 검증하지 않았다.
- Android와 Cloudflare 계정 준비는 별개다. 공유 범위는 API·Firebase의 환경 역할이다.

## 저장소와 실제 배포

| 항목             | 확인된 증거                                                                                                                                                         | 한계                                                                         |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| 소스 기준        | 11월 29일 origin/main 137aa5a5로 fast-forward 완료                                                                                                                  | 기존 작업 파일 보존 확인                                                     |
| 웹 운영 배포     | [run 46149041884](https://github.com/YAPP-admin/yapp-plus-frontend/actions/runs/46149041884), SHA 137aa5a56ae589a4ff550b249274ba256efef7fa의 Deploy Production 성공 | 현재 Vercel alias·배포 ID는 별도 조회 필요                                   |
| 어드민 운영 배포 | [run 46119430918](https://github.com/YAPP-admin/yapp-plus-frontend/actions/runs/46119430918), SHA 48bbf662329f100663458f7094e2a781dcb160e8의 Deploy Production 성공 | 이후 조회한 성공 CD들은 어드민 배포 step 생략; job 성공만으로 배포 판단 금지 |
| iOS local IPA    | [run 45158485297](https://github.com/YAPP-admin/yapp-plus-frontend/actions/runs/45158485297), SHA 596e7afab3efbd643e3d7632d31d5549fc8d8991, 1.0.8(22)               | artifact 14811821409, 조회 시 미만료; checksum은 제출 전 검증                |
| iOS 제출         | [run 45163518279](https://github.com/YAPP-admin/yapp-plus-frontend/actions/runs/45163518279)가 위 IPA 제출                                                          | workflow head cc931ca와 IPA 원본 SHA가 다름                                  |
| 운영 OTA         | [run 46149041906](https://github.com/YAPP-admin/yapp-plus-frontend/actions/runs/46149041906), SHA 137aa5a5, runtime 1.0.9                                           | 공개 앱 runtime 1.0.8에는 적용되지 않음                                      |
| EAS 채널         | 고정 CLI 27.4.1 조회: testflight → testflight 브랜치 100%, Active/Unprotected                                                                                       | 조회 목록에 dev 채널 없음                                                    |
| EAS cloud 빌드   | [최신 성공 1.0.0(15)](https://expo.dev/accounts/yapp-plus-official/projects/yapp-plus/builds/b146e688-7374-4428-bffe-5d495a974911), 11월 5일                        | 이후 GitHub local IPA와 별도 목록이며 운영 최신 버전 근거로 사용하지 않음    |

운영 EAS 프로젝트는 yapp-plus-official/yapp-plus, ASC 앱 ID는 6830536097이다.
설정의 runtime 정책은 appVersion이다. 공개 앱 1.0.8(22)와 최신 소스/OTA 1.0.9를 혼동하지 않는다.
운영 세션 저장 키와 Google callback은 유지하며 Dev 연결은 별도 검증한다.
1a단계 작업 트리에서 production 자동 웹 배포·testflight 자동 OTA job을 비활성화했다.
아직 병합·배포하지 않았으므로 원격 자동화가 중단된 상태는 아니다.

## 외부 준비 목록

| 항목                 | 상태와 근거                                                                           | 다음 확인 / 해당 단계                                                        |
| -------------------- | ------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Doppler 통합         | 미준비: CLI 조회에 yapp-plus-admin/web 존재, yapp-plus 없음                           | yapp-plus 생성·dev/prd 이관·앱별 allowlist 검증 / 2                          |
| Doppler 접근         | 확인됨: 기존 프로젝트·config 메타데이터 조회 성공                                     | config별 읽기 전용 서비스 토큰과 CI 최소 권한 / 2                            |
| GitHub 자격          | repo secret 이름 EXPO_TOKEN, FIREBASE_IOS_GOOGLE_SERVICES_PLIST, VERCEL_TOKEN 등 확인 | 이름만 확인했으며 값·Dev 등록 증거 아님; 환경 단위 secret은 별도 / 1~5       |
| Vercel 상태          | 미확인: 현재 alias·배포 ID·Git 연동 자동 배포·관리 권한                               | 관리자 화면 또는 읽기 API로 확인하고 복구 배포 지정 / 1                      |
| 운영 Firebase        | 매핑은 사용자 확정 yappplus-dev; plist 실제 project 검증 미실행                       | 비밀 노출 없이 ID·Bundle·OAuth·APNs 비교 / 2·5                               |
| Cloudflare           | 계정 준비 완료 사용자 확인(11월 29일), 실제 권한·하위 도메인 미확인                   | 계정 ID·배포 권한·고정 URL 검증 / 4                                          |
| Dev ASC              | 미준비: 사용자 확인                                                                   | org.yapp.yappplus.dev 등록, ASC ID·내부 그룹·서명 확인 / 5                   |
| Dev Firebase         | 프로젝트 존재 사용자 확인, iOS 등록 미준비                                            | Bundle 등록, plist·APNs production·OAuth client/callback·백엔드 audience / 5 |
| API CORS·외부 서비스 | 미확인                                                                                | Dev 고정/PR 도메인 정책, Juso/Kakao 등 허용 도메인 / 4                       |
| Android 공유         | 공유안 준비, 수신자·채널 미지정, 실제 전송 없음                                       | 아래 매핑을 담당자에게 전달; Cloudflare 설정 요청 아님 / 0                   |
| 최초 Dev 실기기      | 미준비: 앱이 아직 없음                                                                | 설치·로그인·푸시·웹뷰·OTA 확인 후 자동화 활성 / 5→6                          |

Cloudflare 준비 전에도 승인된 저장소 작업은 가능하다. 실제 CF 배포는 4단계 준비 완료까지,
모바일 자동 배포는 5단계 실기기 확인까지 차단한다. Vercel의 현재 배포/복구 증거는 1단계 적용 전에 필요하다.

## Android 공유안

기존 배포 앱이 사용하는 API 44nk4mnqi7 및 Firebase yappplus-dev를 운영으로 유지합니다.
새 개발 환경은 API vko4mtd7l4 및 Firebase yappplus-prod입니다. 정확한 전체 URL은
[환경 계약](contracts/delivery.md)을 참고하세요. 기존 앱 데이터·인증 연결을 바꾸지 않습니다.
Android 개발 variant의 별도 등록·인증·푸시 설정은 Android 저장소에서 확인해야 합니다.
Cloudflare는 웹·어드민 배포 플랫폼이며 Android 계정 설정과는 관계없습니다.

## 0단계 종료 판단

11월 29일 사용자가 다음 단계 진행을 확인했다. 외부 권한·연결 검증과 Android 실제 공유는
후속 준비 항목으로 유지한다. 저장소 변경 승인과 실제 배포 준비 완료를 구분한다.

웹·어드민 운영 배포는 사용자 리뷰에 따라 실행 시점 main으로 단순화했다. SHA 입력과 CI 조회는 없다.
main branch protection 조회는 404, 적용 rules는 빈 배열이었다. PR 필수 CI 강제는 미설정이며
관리자가 별도로 준비해야 한다. 원격 보호 설정은 이번 작업에서 변경하지 않았다.
