# 2a-1단계: Doppler 통합 설정 준비

2026-11-29 기존 CLI 로그인으로 새 yapp-plus 프로젝트와 기본 dev·prd config 생성을 확인했다.
기존 앱·CI는 아직 연결하지 않았으며 yapp-plus-admin/web 프로젝트도 유지한다.

## 설정 결과

| 키                    | dev                        | prd                    |
| --------------------- | -------------------------- | ---------------------- |
| API_BASE_URL          | 개발 API vko4mtd7l4        | 운영 API 44nk4mnqi7    |
| VITE_JUSO_COORD_KEY   | 기존 admin/dev 값 복사     | 기존 admin/prd 값 복사 |
| VITE_JUSO_SEARCH_KEY  | 기존 admin/dev 값 복사     | 기존 admin/prd 값 복사 |
| VITE_KAKAO_MAP_JS_KEY | 기존 admin/dev 값 복사     | 기존 admin/prd 값 복사 |
| MOBILE_WEB_URL        | 개발 고정 URL 확정 후 추가 | 기존 운영 웹뷰 URL     |

API 전체 URL은 [환경 계약](contracts/delivery.md)을 따른다. API는 config당 한 번만 정의했다.
어드민 키는 원본 dev/prd 값이 동일함을 메모리에서 비교했고 새 값의 일치와 원본 보존을 재확인했다.
값은 로그·문서·파일에 기록하지 않고 stdin으로 전달했다. 빈 config에만 작성해 기존 키를 덮어쓰지 않았다.
자동 생성된 stg·dev_personal은 사용하지 않는다. 모바일 Firebase plist·OAuth·EAS 연결은 아직 추가하지 않았다.

## 다음 리뷰 단위

API 초기화, Turbo 캐시 입력, CI·로컬 실행 연결을 구현한다.
기존 Vercel 설정과 실제 운영 값 일치를 확인한 뒤 연결을 전환한다. 새 프로젝트 생성만으로 배포는 바뀌지 않는다.
이후 모바일 공개 설정의 EAS 동기화와 plist 임시 전달을 별도로 연결한다.
Dev 고정 웹뷰 URL, Dev Firebase iOS 등록·OAuth와 CI용 최소 권한 자격은 준비가 남아 있다.

## 복구·검증

원본 프로젝트와 앱 연결을 유지하므로 현재 운영 복구 작업은 필요하지 않다. 연결 전환 실패 시
기존 프로젝트·설정으로 되돌리고 새 설정을 수정한다. 원본 삭제는 전환 검증 후 별도 단계에서 한다.
실제 Doppler 재조회로 키·값 일치와 원본 보존을 확인했다. 앱 빌드·API 연결 검증은 아직 미실행이다.

앱·CI 연결 구현과 아직 준비되지 않은 배포 자격은 [2a-2단계](doppler-app-config.md)에 기록한다.

위 표는 2a-1 준비 시점의 기록이다. 2a-2 리뷰에서 공식 CLI로 변경하고
`VITE_API_BASE_URL`을 직접 저장했다. 별도 환경 이름 변수는 제거했다. [현재 구성](doppler-app-config.md)을 따른다.
