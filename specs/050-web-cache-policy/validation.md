# 회원 웹 정적 자산 캐시 검증

## 검증 환경

- 기준 코드 `e0c3a02c`
- Vercel CLI `59.13.1`의 Preview prebuilt 배포
- 사용자 기기와 운영 트래픽을 사용하지 않았다.

## Preview 응답

실제 진입 JS·CSS 각 3개의 GET 응답은 `200`, `Cache-Control: public, max-age=31536000, immutable` 및 `Document-Policy: js-profiling`을 반환했다.

`/`, `/index.html`, `/notices`는 `200 text/html`, `Cache-Control: public, max-age=0, must-revalidate`를 반환했다. 고정 이미지에는 `immutable`이 없었다. 없는 JS·CSS 및 이미지의 GET과 HEAD는 `404 no-store`를 반환했다. Vercel 전용 CDN 헤더는 브라우저 응답에서 소비되므로 HTTP 응답의 헤더만으로 1년 CDN TTL을 확정하지 않는다.

## 빌드 후 자산

가상 DSN, 같은 릴리즈와 production 빌드 설정으로 독립 빌드 두 번을 실행하고 각각 Sentry CLI 4.6.0으로 Debug ID를 주입했다. 양쪽의 JS·CSS 18개는 경로와 최종 SHA-256이 모두 같았다. 릴리즈를 변경한 빌드에서는 6개 경로가 바뀌었고 유지된 12개 경로의 최종 바이트는 같았다. 실제 운영 환경 변수와 Sentry 업로드까지 포함한 두 배포의 일치 여부는 별도로 확인해야 한다.

## Preview 별칭 전환

테스트 전용 별칭을 A에서 B로 전환했다. A의 ETag로 문서를 요청하면 B HTML과 새 ETag를 받았다. 첫 번째 전환 직후에는 A의 ETag에 304가 한 차례 반환됐고, 재조회에서는 B가 반환됐다. 지연 시간이나 원인을 확정할 수 없으며 짧은 기간 동안 구버전 문서와 신규 자산 배포가 공존할 수 있는 시나리오를 고려한다.

A에서 읽은 JS 세 경로는 B 배포에서 `404 no-store`였다. 이는 이전 WebView가 아직 캐시하지 않은 청크를 새 배포에서 요청하면 실패할 수 있음을 보여준다. 실제 열린 WKWebView와 Android WebView, 앱 내부 오류 복구 및 동일 별칭의 실기기 캐시 동작은 검증하지 않았다.

## 미완료

- YAP-246 시뮬레이터 Before와 동일 조건에서 요청 수·전송량·홈 준비 시간을 비교한다. 실기기 개선율은 측정 불가로 기록한다.
- 청크 로딩 실패 시 사용자 작업 손실을 고려한 복구 경로와 이전 자산 보존 여부를 결정하고 검증한다.
- Preview의 고정 파일 이름이 해시 형식과 충돌하지 않음을 최종 배포 산출물 기준으로 확인한다.

## 데스크톱 Chrome 캐시 확인

별도 Chrome 프로필에서 운영 자산과 Preview 자산을 각각 두 번 요청했다. CDP의 네트워크 응답과 실제 HTTP 상태를 확인했다.

| 대상                 | 첫 요청  | 두 번째 요청                    |
| -------------------- | -------- | ------------------------------- |
| 운영 진입 JS         | HTTP 200 | 재검증 HTTP 304                 |
| 후보 Preview 진입 JS | HTTP 200 | 디스크 캐시, 네트워크 응답 없음 |

각 요청의 도메인과 파일이 다르며 단일 자산에 대한 데스크톱 Chrome 관찰이다. iOS WebView의 전체 리소스 요청 수와 홈 진입 시간의 Before/After는 아니다.

## 추가 검토

실제 설정 파일 경로는 [vercel.json](../../apps/web/vercel.json)이다. 테스트 전용 Preview 별칭을 A에서 B로 전환한 직후 이전 HTML의 ETag에 한 차례 304가 반환됐으며, 이후 조회에서는 새 HTML의 200을 받았다. 별칭을 A로 되돌려 A 응답을 확인한 뒤 B로 재전환한 실험에서는 첫 조건부 요청부터 새 HTML을 받았다. 반영 지연의 지속 시간이나 빈도는 확정하지 않았다.

현재 운영의 기존 지연 청크도 새 운영 배포에서 HTML로 대체될 수 있다. 공지 상세의 지연 로더가 실패한 Promise를 유지하는 경로에서는 기존 React 경계 초기화만으로 복구되지 않음을 독립 검토했다. 배포 도중 열려 있던 문서가 재시도할 때 사용자 작업 손실을 방지하면서 복구할 방법은 운영 적용 전에 결정해야 한다.

## 동일 웹 산출물의 캐시 정책 비교

동일 커밋 `e0c3a02c`에서 기존 설정과 후보 설정으로 각각 Vercel Preview prebuilt 산출물을 생성했다. 정적 파일 93개의 경로와 SHA-256이 모두 같았다. 실제 두 Preview에서 진입 JS URL과 ETag가 일치했고, Before의 브라우저 헤더는 `max-age=0, must-revalidate`, After는 `max-age=31536000, immutable`이었다.

- Before: https://yapp-plus-m4pcg3x0p-yapp-plus.vercel.app
- After: https://yapp-plus-pc7cvt8ln-yapp-plus.vercel.app

별도 Chrome 프로필에서 동일한 진입 JS를 각 도메인에서 두 번씩 요청한 결과, Before의 두 번째 요청은 HTTP 304와 CDP 기준 85바이트였고 After의 두 번째 요청은 디스크 캐시에서 처리되어 CDP 기준 0바이트였다. 각각 한 번의 관찰이다. 단일 파일의 브라우저 캐시 실험이며 iOS WebView의 전송량이나 홈 준비 시간은 측정하지 않았다. 이 Preview 쌍은 운영 API 주소로 빌드되었다. 개발 계정이나 인증정보를 전달해 홈 측정에 사용하지 않는다. Preview 빌드의 Sentry는 비활성화되며 앱의 허용 도메인과 인증 처리도 별도 확인이 필요하다.

246 측정 세션은 기존 Preview의 웹 API 주소가 운영 환경으로 설정된 것을 확인했다. 개발 API에 대한 Preview origin의 인증 요청 CORS 사전 검사는 403이었다. 두 Preview의 인증 측정에는 개발 계정을 연결하지 않으며, 개발 API 및 브리지의 허용 출처가 확인된 별도 비교 환경이 필요하다.

## macOS WKWebView의 이전 청크 복구 실험

독립 검토 세션은 로컬 서버와 비영구 macOS WKWebView, Vite 8.2.2 및 Stackflow 2.1.4를 사용해 A 문서를 연 상태에서 B로 전환했다. 기존 246 시뮬레이터와 인증정보는 사용하지 않았다.

- A의 지연 JS 또는 CSS를 B에서 제거하면 404 후 기존 경계 초기화만으로는 복구되지 않았다. 수동 문서 새로고침 한 번으로 B 화면과 스타일이 로드됐다.
- B에 A의 지연 JS와 CSS를 같은 URL로 남기면 A 화면이 새로고침 없이 계속 열렸다.
- 새 문서의 청크까지 없는 경우에는 수동 새로고침 후에도 오류가 남았으며 자동 반복 새로고침은 관찰되지 않았다.

이는 앱과 같은 라이브러리로 구성한 독립 재현이며 전체 앱의 오류 UI, 인증 브리지, Vercel 별칭 전환 또는 iOS·Android 앱의 WebView를 검증한 결과는 아니다. 청크 오류에 대한 사용자 주도 새로고침 또는 직전 배포 자산 보존을 운영 적용 전 검토한다.

## YAP-246 로그인 시뮬레이터 Before

YAP-246의 별도 iOS 17.5 시뮬레이터, Dev Debug 앱과 개발 웹에서 캐시 유지를 시도한 홈 재실행 30회 중 26회가 유효했다. 홈 준비 p50은 3,957ms, p75는 4,152ms다. 화면 확인 실패 4회와 계측 누락 4회는 같은 네 시도이며 원인은 미확인이다.

선택된 WebKit 메모리·디스크 캐시 레코드가 1건에서 0건이 된 뒤에도 추가 로그인 없이 홈과 계측이 한 번 확인됐다. 전체 웹 캐시가 비었다는 증명이나 최초 실행 통계는 아니다. 개발 웹 전체 릴리즈 SHA, JS·CSS 요청 수, 304 수와 WebView 전송 바이트, 실제 캐시 적중은 미확인이다. 캐시 정책 적용 후 같은 조건의 After나 실기기 성능과 비교 가능한 결과가 아니다.

상세 Before 기록은 YAP-246 작업의 검증 문서에 보존한다.

## 개발 웹 After 적용

2026-12-24 개발 웹 Cloudflare에 한시적 After를 적용했다. 기준 커밋은 `e0c3a02c`이며 운영 Vercel에는 배포하지 않았다. 개발 환경 빌드와 Sentry Debug ID 주입 후 소스맵을 제거했고, 적용 전 정적 파일 129개의 바이트가 개발 웹의 기존 응답과 같음을 확인했다. `/index.html`은 리다이렉트를 따라간 최종 HTML로 비교했다.

임시 빌드 산출물의 `_headers`에 실제 해시 JS·CSS 54개 경로만 장기 캐시 정책을 추가했다. 배포 후 54개 모두 `public, max-age=31536000, immutable` 및 기존 파일과 같은 바이트를 확인했다. HTML·없는 JS·고정 이미지는 기존 캐시 정책이고, `Document-Policy`도 유지됐다. 개발 웹의 없는 자산은 기존대로 HTML을 반환한다. 운영 Vercel의 후보 규칙과는 구별한다.

Before Worker 버전 `89f30473-e034-4072-bbc9-84e9eb6a640b`, After Worker 버전 `e4e38f24-be91-4169-abd2-00eb735a44cf`. 오류 시 Before 버전으로 Worker를 되돌릴 수 있지만 이미 브라우저에 저장된 immutable 응답은 즉시 회수되지 않는다. 측정 후 다음 개발 배포가 After를 덮어쓸 수 있다.

동일 기기·앱·인증 조건의 시뮬레이터 비교는 YAP-246 세션에서 진행한다. Cloudflare의 `_headers`는 해당 실험에서만 생성한 빌드 산출물이며 저장소 배포 정책으로 반영하지 않았다.

## Cloudflare 개발 배포 설정 로컬 검증

Cloudflare Wrangler 4.169.1 로컬 서버의 `/assets/*.js` 와일드카드 실험에서 실제 JS와 없는 JS 경로 모두 `public, max-age=31536000, immutable`을 반환했다. 없는 JS에는 기존 SPA fallback의 HTML과 200이 반환됐다. `/login`의 HTML은 기본 재검증 정책을 유지했다. 없는 자산의 HTML도 장기 캐시될 수 있다는 제한을 확인하고 개발 환경에서 수용했다. 실제 개발 배포와 실기기 캐시 적중은 아직 확인하지 않았다.

HTML 경로 `/`, `/login`의 로컬 응답에서 `Cache-Control: public, max-age=0, must-revalidate`와 `Cloudflare-CDN-Cache-Control: s-maxage=31536000`을 확인했다. JS·CSS 경로에는 HTML용 CDN 헤더가 남지 않았다. 로컬 응답 헤더 검증이며 Cloudflare 정적 자산 CDN의 실제 TTL, 배포 전환과 최신 HTML 노출은 검증하지 않았다.

## YAP-246 개발 앱 After 측정

After는 동일 iOS 17.5 시뮬레이터와 Dev Debug 앱에서 22회 시도 중 12회가 유효했다. 홈 준비 p50은 5,045ms, p75는 5,195ms다. 실패 10회와 계측 누락 10회는 같은 시도이며 연속 3회 실패 후 중단했다. Before는 30회 중 유효 26회, p50 3,957ms, p75 4,152ms, 실패와 누락이 같은 4회였다.

앱 바이너리와 Metro 번들 지문, 공개 HTML과 직접 참조 JS·CSS 19개 묶음은 Before와 일치했다. After 준비 실행은 재로그인 없이 성공했지만 WebView가 장기 캐시 헤더를 실제로 저장·사용했는지 확인하지 못했다. 실패 후 Expo 개발 서버 선택 화면이 한 차례 관찰됐고, 다른 실패의 원인은 미확인이다. 두 조건의 실패율, 표본 수, 네트워크와 WebView 실제 캐시 적중이 통제되지 않았으므로 시간 차이를 캐시 정책의 효과로 해석하지 않는다.

JS·CSS 요청 수, 304 수, 전송량과 WebView 로컬 캐시 적중은 미측정이다. 개발 웹 After 적용은 일시적인 실험 상태로 남아 있으며 Worker Before 버전으로 복구할 수 있다.
