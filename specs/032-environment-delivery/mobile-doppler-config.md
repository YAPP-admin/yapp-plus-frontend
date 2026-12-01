# 2b-1단계: 모바일 Firebase 파일 전달

웹·어드민 연결 커밋은 `a679740e`다. 이번 리뷰는 운영 수동 IPA 빌드의 Firebase plist 전달만 변경한다.

## 변경

- 기존 GitHub Secret 대신 `yapp-plus/prd`의 `FIREBASE_IOS_GOOGLE_SERVICES_PLIST`를 읽는다.
- 공식 Doppler 설치 Action과 기존 `DOPPLER_TOKEN_PRD`를 사용한다.
- plist 원문은 CLI stdout에서 runner 임시 파일로 바로 저장한다. 환경 변수에는 파일 경로만 전달한다.
- 기존 plist 형식 검사를 유지하고 빌드 성공·실패 모두 임시 파일을 삭제한다.
- 앱 식별자·Firebase 프로젝트·서명·OTA 채널은 변경하지 않는다.

## 준비와 복구

사용자가 기존 운영 앱의 plist 원문을 Doppler prd에 등록했다. CLI로 내용을 출력하거나 파일로
저장하지 않고 조회·파싱하여 운영 Firebase `yappplus-dev`와 Bundle ID
`org.yapp.yappplus`의 일치를 확인했다. GitHub Secret 원문과의 동일성은 직접 비교하지 못했다.
plist에 `CLIENT_ID`·`REVERSED_CLIENT_ID`가 없어 Google OAuth 설정 비교는 미확인이다.
기존 앱의 OAuth 설정은 변경하지 않는다.

기존 GitHub Secret은 삭제하지 않는다. 연결 장애 시 파일 준비 단계만 이전 커밋의 GitHub Secret
주입 방식으로 되돌린다. 새 IPA 빌드·제출과 운영 앱 변경은 이번 검증에 포함하지 않는다.

## 후속 리뷰

모바일 API·OAuth 공개 설정 주입, EAS 환경 동기화, Dev 프로필은 별도 리뷰 단위다.
개발 웹뷰 고정 주소와 Dev Firebase iOS 등록은 아직 준비가 필요하다.
운영 OTA 자동 게시는 설치본 호환성 검증 연결 전까지 비활성 상태를 유지한다. Dev는 fingerprint로 구분하여 자동 게시한다.

## 검증

Actionlint·ShellCheck·포맷·공백 검사를 통과했다. CLI help로 사용하는 인자를 확인했다. 전체 `node --run check`도 통과했다(lint·typecheck 각 7개, 테스트 5개 모두 새 실행).
실제 Doppler plist 조회·형식·프로젝트·Bundle 검증을 통과했다. GitHub Service Token을 통한
조회와 macOS IPA 빌드·로그인·푸시 실기기 검증은 미실행이다.
모바일 제품 코드·설정·의존성은 변경하지 않아 이번 단위에서는 expo:doctor를 실행하지 않는다.
