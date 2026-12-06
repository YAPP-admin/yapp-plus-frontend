# 실행·환경·공개 브리지 계약

## 앱 생명주기

기존 AppBridgeState에 `appLifecycleState?: 'active' | 'inactive' | 'background' | 'unknown'`을 추가한다.
네이티브 AppState 초기값·변화를 전달하고 웹은 기존 브리지 신뢰 경계에서 검증한다. 새로운 필수 메서드·notificationOpen 필드는 추가하지 않는다.
필드가 없거나 unknown이면 document.visibilityState로 판단한다. inactive/background이면 웹 visible만으로 전면 복귀로 판단하지 않는다.
이전 웹은 추가 필드를 사용하지 않아 기존 동작을 유지하고, 새 웹+이전 native도 visibility fallback으로 동작한다.

## 웹 설정

| 설정                 | 계약                             |
| -------------------- | -------------------------------- |
| VITE_POSTHOG_KEY     | 운영 프로젝트의 공개 수집 키     |
| VITE_POSTHOG_HOST    | https://us.i.posthog.com         |
| VITE_POSTHOG_ENABLED | 명시적 true만 활성화, 기본 false |

운영 Vercel 빌드(VERCEL_ENV=production, MODE=production, DEV=false)·운영 VITE_API_BASE_URL·YAPPPlusWebView 식별자가 모두 일치할 때만 수집한다. 별도 환경 이름 변수는 추가하지 않는다. 일반 브라우저·Dev 앱의 개발 웹·로컬·Preview·모킹·fixture·테스트는 명시적으로 켜도 비활성화한다.
운영 API 주소는 환경을 선택하는 매핑이 아니라 수집 허용 목록이다. 배포 설정은 [환경 분리 계약](../../032-environment-delivery/contracts/delivery.md)의 Doppler prd를 따른다.
잘못된 값·키 누락 시 SDK를 초기화하지 않으며 기존 앱은 실행한다. 실제 키는 문서·테스트 로그에 남기지 않는다.
`.env.example`, 기존 Vercel 환경 설정·검증과 Turbo 입력을 함께 반영한다.

## 네이티브 수집 책임

네이티브 오류·크래시·회원 식별·심볼 전달은 별도 Sentry 작업이 담당한다. MOBILE_POSTHOG_* 환경 변수와 PostHog 네이티브 SDK는 도입하지 않는다.

## 프로젝트와 녹화

US 리전의 YAPP+ Production만 사용한다. 운영 웹 녹화는 100%로 시작하며 프로젝트 설정에서 비율·중단을 제어한다.
입력·텍스트는 기본 마스킹하고 검토한 고정 버튼·메뉴·제목·안내만 공개한다. 앱 기본 /images/ 리소스와 화면 표현·상태 속성은 허용하며 사용자 이미지·동적 속성은 차단한다. 클릭의 ui_action은 코드 허용 목록의 고정 식별자만 전달한다.
자동 이벤트와 녹화 모두 URL query/hash를 제거한다. 자동 클릭에서 요소 텍스트·속성을 제한한다.
네트워크 본문·헤더·콘솔·캔버스 녹화를 끈다. 프로젝트의 오류 수집 설정이 웹 오류 자동 수집을 켜지 못하도록 웹에서 명시적으로 끈다.

## 네이티브 소스맵·심볼

PostHog CLI 업로드는 도입하지 않는다. 소스맵·dSYM·OTA 심볼 연결은 Sentry 작업에서 실제 배포 산출물 기준으로 구성한다.
