# 클립보드 브리지 계약

## 공개 인터페이스

- `copyClipboard(text: string): Promise<void>`로 원문을 전달하고 쓰기 완료 후 resolve한다.
- 네이티브 경계에서 비어 있지 않은 문자열인지 검사한다. trim·숫자 변환을 하지 않는다.
- 입력·OS 쓰기 오류는 원문을 포함하지 않는 Error로 reject한다. 별도 결과 객체·오류 코드·응답 스키마는 두지 않는다.
- 웹 공개 진입점 `@yapp-plus/app-bridge/web`의 copyClipboard가 앱·브라우저를 분기한다.
  앱은 브리지, 일반 브라우저는 navigator.clipboard.writeText를 사용한다.
- 구버전 앱은 RPC나 브라우저 API를 호출하지 않고 앱 업데이트 안내 오류를 반환한다.
- linkBridge의 throwOnError에 copyClipboard를 포함해 RPC 실패·timeout이 성공으로 처리되지 않게 한다.
- 호출 화면의 Mutation은 resolve 시 성공 안내, reject 시 실패 안내를 담당한다. 클립보드 원문은 로그·응답·브리지 상태에 보관하지 않는다.

## iOS 구현과 호환

- 현재 SDK가 지정한 expo-clipboard ~58.0.4로 setStringAsync를 호출한다. true이면 완료하고 false·예외는 reject한다.
- 앱 버전 1.0.10와 기존 appVersion runtime 정책을 유지한다. 새 모듈은 OTA로 기존 1.0.8 바이너리에 추가할 수 없어 새 iOS 빌드 설치가 필요하다.
- Android 네이티브 앱은 이 저장소 밖에서 관리한다. 공용 계약만 제공하며 Android 구현 완료로 보고하지 않는다.

## 단계·복구

- 2단계는 계약·복사 함수·iOS 구현과 검증까지다. 정산 버튼은 3단계에서 연결한다.
- 새 빌드 검수 후 웹 연결을 반영한다. 문제 발생 시 웹 복사 연결을 비활성화하고 안내한다.
  네이티브 결함은 수정된 새 빌드로 복구하고 1.0.10 코드를 1.0.8 runtime에 배포하지 않는다.
- 클립보드 읽기·자동 복사·권한 요청 UI·기존 클립보드 복원은 범위 밖이다.

## 설정 열기에도 적용하는 단순 실행 계약

- 웹 openAppSettings(): Promise<void>는 성공 시 resolve, 미지원·통신·실행·응답 오류 시 reject한다.
- 네이티브 openAppSettings의 기존 SUCCESS/ERROR 객체 계약은 유지한다. 웹 경계에서만 검증하여 void/rejection으로 변환한다.
  새 웹+기존 앱과 기존 웹+현재 앱 모두 기존 호출을 유지하며 새 iOS 빌드는 필요하지 않다.
- 설정·출석·개발 화면은 반환 객체를 해석하지 않는다. 설정 실행만으로 권한 재측정·출석 제출을 시작하지 않는다.
