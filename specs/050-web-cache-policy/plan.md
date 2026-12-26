# 회원 웹 정적 자산 캐시 계획

## 환경

회원 웹은 Vite 정적 SPA이며 운영은 Vercel, 개발은 Cloudflare에 배포한다. 운영 진입 문서의 기존 SPA fallback은 없는 자산 경로에도 HTML을 반환한다.

## 후보 정책

- HTML의 브라우저 정책은 `Cache-Control: public, max-age=0, must-revalidate`, Vercel CDN 정책은 `Vercel-CDN-Cache-Control: s-maxage=31536000`을 사용한다.
- 콘텐츠 해시 JS·CSS 성공 응답: `Cache-Control: public, max-age=31536000, immutable`
- 고정 URL 자산은 기존 정책을 유지한다. 없는 자산은 `404 no-store`로 처리한다.

개발 Cloudflare는 SPA fallback 동작을 유지하고 `public/_headers`에서 HTML 등 기본 응답의 브라우저 재검증과 `Cloudflare-CDN-Cache-Control: s-maxage=31536000`을 명시한다. `/assets/*`와 고정 서비스 워커 파일에는 HTML용 CDN 헤더를 제거하고, `/assets/*.js`, `/assets/*.css`에는 브라우저 장기 캐시를 적용한다. 고정 이름의 JS·CSS와 없는 자산 요청에 반환된 HTML에도 장기 캐시가 적용될 수 있다. Cloudflare 정적 자산의 버전별 CDN 캐시는 자동으로 작동하므로 이 헤더가 실제 엣지 TTL에 미치는 영향은 배포 환경에서 검증한다.

## 검증과 결정

Vercel Preview에서 설정 후보가 실제 파일을 찾은 경우에만 immutable을 적용하는지 확인한다. 경로 헤더 규칙이 누락 파일의 HTML fallback에도 적용된다면 해당 방식은 사용하지 않는다. 새 배포 전후 같은 운영 별칭의 HTML과 참조 자산을 확인한다. 브라우저에 전달되는 헤더와 CDN 캐시 상태를 각각 확인한다.

## 롤백

헤더 설정을 이전 버전으로 되돌린다. 이미 장기 캐시된 파일이 문제라면 내용을 바꾸어 새 해시를 만들고 HTML이 그 경로를 참조하도록 배포한다. YAP-246의 측정 중인 운영 배포는 변경하지 않는다.
