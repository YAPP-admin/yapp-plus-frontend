# 웹·어드민 Cloudflare 배포 준비

사용자 리뷰에 따라 어드민은 TanStack Start·Nitro를 유지한다. SPA 전환·Nitro 플러그인 제거와
어드민 `vercel.json` 추가는 취소했다. 웹뷰는 기존 정적 SPA를 유지한다.

## 구성

| 앱     | Worker              | 빌드 방식               | 배포 설정                               |
| ------ | ------------------- | ----------------------- | --------------------------------------- |
| 웹뷰   | yapp-plus-web-dev   | Vite 정적 SPA           | apps/web/wrangler.jsonc                 |
| 어드민 | yapp-plus-admin-dev | Nitro cloudflare_module | apps/admin/.output/server/wrangler.json |

어드민의 원본 `wrangler.json`에는 Worker 이름·날짜만 설정하고 서버 진입점·자산 경로는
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

## 개발 자동·수동 배포

`.github/workflows/ci.yml`의 `deploy-development` job은 `needs: verify`로 검증 성공 후 실행한다.
별도 `cd.yml`과 `workflow_run`, 마지막 성공 배포 조회와 GitHub deployment 기록은 제거했다.
운영 Vercel 수동 배포 정책은 유지한다.

- main push: `github.event.before → github.sha` 범위의 Turbo 영향 판정으로 앱별 배포 여부를 결정한다.
- 최초 push의 before가 0이면 전체 배포한다.
- 수동 실행: GitHub Actions → CI → Run workflow에서 main과 app(web/admin/all)을 선택한다.
  선택한 앱은 변경 감지를 건너뛰고 강제 배포한다. CI 검증은 동일하게 실행한다.
- 다른 브랜치의 수동 실행과 PR에서는 개발 배포를 하지 않는다.
- CI 워크플로와 Turbo 영향 판정 Action을 Turbo 입력에 포함한다. 별도 배포 설정 감지 Action은 호출하지 않는다.
- 앱별 배포는 직렬화하며 main 실행은 중간 취소하지 않는다. PR 실행만 새 커밋으로 취소한다.
- 게시 직전 최신 main과 검사한 SHA를 비교한다. 수동 실행 중 main이 바뀌어 생략되면 최신 main으로 다시 실행한다.
- 배포 결과는 Actions 요약에 SHA·URL을 기록한다. Cloudflare 버전 메시지에는 SHA·실행 ID를 남긴다.

직전 push만 비교하므로 이전 배포 실패·생략분이 다음 자동 배포에 포함된다고 보장하지 않는다.
배포 실패 후에는 최신 main에서 해당 앱을 수동 강제 배포한다.
Doppler 설정만 변경한 경우에도 같은 수동 경로를 사용한다.
GitHub 자격·실제 배포 권한은 Actions 실행 전이라 미검증이다.
워크플로가 main에 반영되어야 수동 실행 UI와 자동 배포를 사용할 수 있다.
PR Preview와 모바일 Dev 자동 배포는 이 워크플로에서 활성화하지 않는다.

현재 Nitro의 JSONC 파서가 마지막 쉼표를 거부하므로 어드민 원본 설정은 일반 JSON으로 관리한다.

## CI 통합 변경 검증

- Actionlint·ShellCheck·전체 포맷·공백 검사 통과.
- 전체 check 통과: lint 7개·typecheck 7개·테스트 5개 모두 새 실행.
- 개발 빌드는 최초 실행에서 JSONC 파싱 문제로 어드민만 실패했다. 일반 JSON으로 수정 후
  어드민 새 실행·웹뷰와 Storybook 캐시 재사용으로 전체 통과했다.
- 수정된 어드민 산출물의 Wrangler dry-run 통과.
- 실제 GitHub 수동 실행·자동 배포·Cloudflare 권한·CORS는 미검증이다.
