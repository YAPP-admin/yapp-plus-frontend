# 환경 및 배포 계약

[#512](https://github.com/YAPP-admin/yapp-plus-frontend/issues/512)의 이번 확정 매핑이다.
Firebase 프로젝트 이름의 dev/prod 접미사를 실제 서비스 역할로 해석하지 않는다.

## 환경 매핑

| 항목              | 운영                                                          | 개발                                                          |
| ----------------- | ------------------------------------------------------------- | ------------------------------------------------------------- |
| 웹·어드민         | 기존 Vercel 프로젝트·주소 유지                                | 앱별 고정 Workers 주소, PR별 Preview                          |
| VITE_API_BASE_URL | `https://44nk4mnqi7.execute-api.ap-northeast-2.amazonaws.com` | `https://vko4mtd7l4.execute-api.ap-northeast-2.amazonaws.com` |
| Firebase 프로젝트 | `yappplus-dev`                                                | `yappplus-prod`                                               |
| iOS 이름          | `YAPP+`                                                       | `YAPP+ Dev`                                                   |
| Bundle ID         | `org.yapp.yappplus`                                           | `org.yapp.yappplus.dev`                                       |
| OTA 채널          | `testflight`                                                  | `dev`                                                         |
| EAS 프로필        | `testflight` 유지                                             | `testflight-dev` 추가                                         |
| EAS 환경          | `production` 명시                                             | `preview` 명시                                                |
| Doppler           | `yapp-plus/prd`                                               | `yapp-plus/dev`                                               |
| TestFlight APNs   | `production`                                                  | `production`                                                  |

운영 웹뷰 주소는 `https://yapp-plus-web.vercel.app`을 유지한다. Dev 웹·어드민 주소와 scheme,
OAuth client/callback, ASC 앱 ID는 외부 등록 후 확정한다. 운영 scheme과 인증 값은 유지한다.
EAS 프로젝트 `e34d595c-d553-4007-ac7c-8e85d6549e44`를 공유하며 환경·채널·앱 식별자는 분리한다.
운영 OTA는 [호환 변경 자동 게시 정책](../ota-policy.md)을 따른다. main CI 성공 후 실제 운영 앱의
runtime·네이티브 구성과 호환되는 변경만 기존 testflight 채널에 자동 게시한다.

## 설정 전달

- 웹·어드민은 Doppler config의 VITE_API_BASE_URL을 직접 사용한다. 별도 환경 이름 변수와 API 주소 매핑은 두지 않는다.
- 웹·어드민은 공식 Doppler CLI로 config를 직접 주입한다. 브라우저 공개 값은 `VITE_` 이름으로
  구분하고 API 주소는 VITE_API_BASE_URL 값으로 주입한다. 앱별 CLI allowlist는 사용자 리뷰로 제거했다.
- 공용 API 생성물은 수정하지 않는다. 각 앱 초기화에서 VITE_API_BASE_URL을 주입한다.
- 웹·어드민은 초기화 시 `VITE_API_BASE_URL`이 존재하고 HTTP(S) URL 형식인지 검증한다. 누락·빈 값·잘못된 URL은 해당 앱의 초기화를 중단하며 상대 경로로 API 요청하지 않는다. 선택적 분석·관측 설정의 비활성화 정책은 유지한다.
- 모바일은 역할·API origin·Firebase project·Bundle·웹뷰 URL을 검증한다. 누락 시 운영 fallback 금지.
- 모바일 Build/OTA 전에 같은 환경의 공개 값을 EAS에 동기화하고 관리 대상 키의 누락·잔존을 검사한다.
- 동기화·검증·빌드/업데이트는 환경별 직렬화하며 설정 지문을 배포 기록에 남긴다.
- plist는 네이티브 빌드에만 임시 전달하고 종료 시 제거한다. OTA에는 plist 파일을 요구하지 않는다.
- 서명은 기존 EAS 관리를 유지한다. 비밀은 번들·로그·캐시·배포 메타데이터에 넣지 않는다.
- Turbo의 해당 task에 환경별 공개 빌드 입력을 선언한다. 공개 설정 지문과 native 호환 지문을 구분한다.

## 배포 입력과 검증

- 웹·어드민 운영 수동 실행은 대상 앱만 받는다. main에서 실행한 github.sha를 checkout하고 기록한다.
  SHA 입력·main 포함 검사·CI 이력 조회는 하지 않는다. 검증은 PR 필수 CI와 main 보호에 맡긴다.
  모바일 build도 수동 실행 시점 main을 사용한다. submit은 선택한 빌드 실행의 head_sha와 IPA를 사용한다.
- 모바일 수동 제출은 지정한 빌드 실행의 성공·저장소·workflow·main 출처를 확인하고 해당 실행의
  head_sha와 IPA를 사용한다. checksum 파일로 한 번만 검사하며 별도 출처 메타데이터는 두지 않는다.
  만료/불일치 artifact는 실패하고 새 빌드로 대체하지 않는다. OTA runtime 검사는 후속 단계에서 다룬다.
- Dev OTA 자동 실행은 main push CI 검증 성공·기존 모바일 영향 판정·현재 최신 head를 확인하고 게시한다. 운영 채널 게시를 거부한다.
- PR Preview는 성공한 신뢰 가능한 PR CI의 정확한 최신 head만 사용하고 URL·SHA를 기록한다.
  fork/비신뢰 입력에 자격을 노출하지 않는다. 종료 이벤트와 배포의 경합도 확인한다.
- 설정 변경 수동 실행은 앱·환경을 명시하고 영향 판정 생략 대신 호환성을 다시 검사한다.
- native 기준선은 환경·플랫폼별 마지막 성공 빌드다. 없음은 최초 빌드, 조회 실패는 중단이다.
- native/runtime 변경이면 검토된 appVersion 증가가 필요하며 빌드 번호는 자동 증가한다.
  JS/에셋 변경은 호환성이 확인된 경우만 OTA로 처리한다. 재제출 전 업로드 상태를 조회한다.

## 운영 태그와 기록

별도 응답 확인 없이 Vercel 배포 성공 시 실제 SHA에 annotated tag를 만든다. KST 기준
`web-prod/YYYYMMDD-HHmm`, `admin-prod/YYYYMMDD-HHmm`이다.
메시지에는 앱·환경·배포 URL·SHA·Actions 실행 링크를 남긴다.
같은 분에 같은 앱을 다시 배포해 태그가 겹치면 기록 단계가 실패한다. 기존 태그는 덮어쓰지 않는다.
배포 URL과 SHA를 보존하고, 기록 복구 시 다른 이름으로 태그를 수동 생성한다.
태그가 배포 트리거가 되지 않게 하며 기록 실패를 배포 실패와 구분한다.

## 2026-11-30 Dev 정책 변경

위 native 기준선 자동 조회·버전 증가 규칙은 운영 appVersion 호환성 관리에 한정한다.
Dev는 `fingerprint` runtime으로 전환하며 빌드와 OTA의 네이티브 구성이 일치할 때만 수신한다.
Dev의 자체 지문 기록·마지막 성공 빌드 조회·자동 IPA 분기는 사용하지 않는다.
Dev 네이티브 빌드·제출은 수동이며, OTA는 환경 연결 후 실기기 검증과 별개로 자동 게시한다.
Dev Build/OTA의 지문 계산에는 동일한 Firebase plist 입력도 필요하므로 plist를 runner 임시
파일로 제공하고 종료 후 삭제한다. 원문이나 인증 정보를 artifact·로그에 저장하지 않는다.
운영의 기존 appVersion 정책은 1.0.11 새 바이너리로 별도 전환하기 전까지 유지한다.
