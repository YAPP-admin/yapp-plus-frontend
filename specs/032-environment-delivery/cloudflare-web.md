# 웹·어드민 Cloudflare 배포 준비

사용자 리뷰에 따라 어드민은 TanStack Start·Nitro를 유지한다. SPA 전환·Nitro 플러그인 제거와
어드민 `vercel.json` 추가는 취소했다. 웹뷰는 기존 정적 SPA를 유지한다.

## 구성

| 앱     | Worker              | 빌드 방식               | 배포 설정                               |
| ------ | ------------------- | ----------------------- | --------------------------------------- |
| 웹뷰   | yapp-plus-web-dev   | Vite 정적 SPA           | apps/web/wrangler.jsonc                 |
| 어드민 | yapp-plus-admin-dev | Nitro cloudflare_module | apps/admin/.output/server/wrangler.json |

어드민의 원본 `wrangler.jsonc`에는 Worker 이름·날짜만 설정하고 서버 진입점·자산 경로는
Nitro가 생성한다. 웹뷰만 SPA fallback을 사용하며 어드민 경로는 Nitro 서버가 처리한다.
두 앱의 버전별 Preview URL은 비활성화한다.

## 실행

저장소 루트에서 개발 설정을 주입해 빌드한다.

```sh
doppler run --project yapp-plus --config dev -- env NITRO_PRESET=cloudflare_module node --run build
pnpm dlx --allow-build=esbuild@0.28.2 --allow-build=workerd@1.20261127.1 wrangler@4.169.1 deploy --config apps/web/wrangler.jsonc
pnpm dlx --allow-build=esbuild@0.28.2 --allow-build=workerd@1.20261127.1 wrangler@4.169.1 deploy --config apps/admin/.output/server/wrangler.json
```

Wrangler와 설치 스크립트 허용은 확인한 버전에 한정한다. 버전 갱신 시 허용 버전도 검토한다.
운영 어드민은 기존처럼 `NITRO_PRESET=vercel`로 빌드한다. Turbo 입력에 preset과 Vercel 환경을
추가해 다른 플랫폼의 빌드 캐시를 재사용하지 않는다.

## 준비와 검증

GitHub Secret `CLOUDFLARE_API_TOKEN`과 Variable `CLOUDFLARE_ACCOUNT_ID` 등록을 확인했다.
실제 값·권한은 Actions 실행 전이라 미검증이며 로컬 Wrangler는 미로그인 상태다.
계정 하위 도메인은 사용자 화면에서 `yappplus-official.workers.dev`로 확인했다.

실제 배포·로그인·CORS·운영 세션·실기기 검증은 아직 실행하지 않았다.
검증 결과:

- Cloudflare preset 전체 빌드: 3개 모두 새 실행으로 통과.
- Vercel preset 운영 설정 어드민 빌드: 새 실행으로 통과, Functions 산출물 생성 확인.
- 어드민 Nitro 산출물 Wrangler dry-run 통과.
- 로컬 workerd에서 `/login`·`/members`와 정적 자산 응답 200 확인.

이전 어드민 SPA 빌드 결과는 현재 Nitro 배포의 검증 근거로 사용하지 않는다.
검증된 개발 웹뷰 URL을 Doppler dev의 `MOBILE_WEB_URL`에 등록한 뒤 Dev 앱에 연결한다.

## 복구

Vercel 운영 preset과 기존 앱 설정을 유지한다. 개발 배포 장애 시 Cloudflare의 이전 정상 버전으로
복구한다. 최초 배포 실패 시 모바일 URL은 변경하지 않는다.

## 근거

[Nitro Cloudflare 배포](https://nitro.build/deploy/providers/cloudflare)와
[Workers 정적 자산](https://developers.cloudflare.com/workers/static-assets/)을 따른다.
