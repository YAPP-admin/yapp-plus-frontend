# 빌드와 배포

[CI](../.github/workflows/ci.yml)는 변경 요청, `main` 푸시와 수동 실행에서 품질을 검증합니다.
변경 요청에는 별도 미리보기 배포가 없습니다. 개발 웹과 관리자 화면은 Cloudflare에서 확인합니다.

| 대상                               | 게시 위치                    | 실행 조건                                                                      |
| ---------------------------------- | ---------------------------- | ------------------------------------------------------------------------------ |
| 회원 웹·관리자 개발 환경           | Cloudflare Workers           | `main` 검증 후 영향받은 앱 또는 CI 수동 실행에서 선택한 앱                     |
| 회원 웹·관리자 운영 환경           | Vercel                       | 검증된 `main`에서 [Deploy Manual](../.github/workflows/deploy-manual.yml) 실행 |
| [웹훅](../apps/webhooks/README.md) | Cloudflare Workers 운영 환경 | `main` 검증 후 웹훅 관련 변경이 있을 때                                        |
| [iOS 앱](../apps/mobile/README.md) | EAS Update                   | `main` 검증 후 모바일 변경과 업데이트 조건에 따라 실행                         |
| [공용 UI](#storybook)              | GitHub Pages                 | Storybook 관련 파일 변경 또는 수동 게시                                        |

## 로컬 빌드

[개발 환경](../README.md#시작하기)을 준비한 뒤 저장소 루트에서 필요한 빌드를 선택합니다.

```sh
# 전체
mise exec -- doppler run --project yapp-plus --config dev -- node --run build

# 회원 웹 또는 관리자 웹
mise exec -- doppler run --project yapp-plus --config dev -- pnpm --filter @yapp-plus/web build
mise exec -- doppler run --project yapp-plus --config dev -- pnpm --filter @yapp-plus/admin build
```

운영 설정을 검증할 때는 `dev`를 `prd`로 바꿉니다. 두 앱은 Doppler의 `VITE_API_BASE_URL`을
사용합니다. 관리자 주소 검색·좌표·지도 설정도 통합 프로젝트에서 관리합니다. 브라우저에 공개할
수 있는 값에만 `VITE_` 접두사를 사용합니다. [Doppler 연결과 복구](../specs/032-environment-delivery/doppler-app-config.md)를
참고하세요.

## 개발 환경 배포와 복구

Turbo는 푸시 전후 커밋을 비교해 영향받은 앱을 찾습니다. CI 워크플로와 영향 판정 Action도 빌드
입력에 포함합니다. 앱별 작업은 독립적으로 실행하고 같은 앱의 배포는 순서대로 처리합니다.

개발 배포가 실패했거나 Doppler 설정만 바뀌었다면 Actions → CI → Run workflow에서 `main`과
`app`(`web`, `admin`, `all`)을 선택합니다. 검증이 끝나면 선택한 앱을 강제로 배포합니다.
다음 푸시의 영향 판정에는 이전 실패분이 자동으로 포함되지 않습니다. 게시 직전 `main`이
바뀌었다면 배포를 건너뛰므로 최신 커밋에서 다시 실행합니다.
[Cloudflare 배포 안내](../specs/032-environment-delivery/cloudflare-web.md)에서 구성을 확인할 수 있습니다.

## 운영 환경 배포와 복구

Actions → Deploy Manual에서 검증된 `main`과 `app`(`web`, `admin`, `all`)을 선택합니다.
대기 중 브랜치가 바뀌어도 실행 시점의 커밋을 배포합니다. 실행 요약에서 커밋 SHA와 배포 URL을 확인합니다.
실패한 작업을 다시 실행하면 같은 커밋으로 재시도할 수 있습니다.

두 프로젝트는 Vercel의 `yapp-plus` 팀에서 관리합니다.

| 앱        | 프로젝트          | Root Directory | Framework      |
| --------- | ----------------- | -------------- | -------------- |
| 회원 웹   | `yapp-plus-web`   | `apps/web`     | Vite (`dist`)  |
| 관리자 웹 | `yapp-plus-admin` | `apps/admin`   | TanStack Start |

[회원 웹 설정](../apps/web/vercel.json)은 빌드 결과 경로를 `dist`로 고정하고 SPA 공개 경로를
`index.html`로 연결합니다. 관리자는 Output Directory를 재정의하지 않습니다.

### GitHub Actions 설정

Settings → Environments에서 `production`을 만들고 배포 브랜치를 `main`으로 제한합니다.
1인 운영 중에는 직접 승인할 수 없는 배포가 대기하지 않도록 Required reviewers를 설정하지 않습니다.

| 종류     | 이름                                               | 용도                                |
| -------- | -------------------------------------------------- | ----------------------------------- |
| Secret   | `VERCEL_TOKEN`                                     | Vercel 배포 및 Turbo 원격 캐시 인증 |
| Secret   | `DOPPLER_TOKEN_DEV`, `DOPPLER_TOKEN_PRD`           | 개발·운영 설정 읽기                 |
| Secret   | `CLOUDFLARE_API_TOKEN`                             | Workers 배포                        |
| Variable | `CLOUDFLARE_ACCOUNT_ID`                            | Cloudflare 계정                     |
| Variable | `VERCEL_ORG_ID`                                    | Vercel 팀                           |
| Variable | `VERCEL_WEB_PROJECT_ID`, `VERCEL_ADMIN_PROJECT_ID` | 앱별 Vercel 프로젝트                |

[Vercel 토큰](https://vercel.com/account/settings/tokens)은 `yapp-plus` 범위로 발급해 GitHub Secret에 저장합니다.
Turbo는 이 값을 `TURBO_TOKEN`으로 받고 `TURBO_TEAM`에 팀 이름을 사용합니다. 인증 정보가 없는
포크와 로컬 환경은 로컬 캐시만 사용합니다. 토큰을 로그·실행 요약·산출물에 출력하지 않고
`.vercel/`이나 `.env.local`을 커밋하지 않습니다. Vercel GitHub App에 저장소 접근 권한이
부여되면 원격 캐시 인증을 OIDC로 전환할 수 있습니다.

### 관리자 배포 성공 후 404_NOT_FOUND가 표시될 때

관리자는 GitHub Actions에서 빌드한 결과를 `vercel deploy --prebuilt`로 올립니다. Vercel Functions용
출력이 빠졌다면 [배포 Action](../.github/actions/vercel-deploy/action.yml)의 관리자 빌드 로그를 확인합니다.

1. `WARNING! Build not running on Vercel` 경고와 Nitro의 `node-server` preset이 표시되고
   `.output/public` 또는 `.output/server`만 생성된 경우를 확인합니다.
2. 관리자 빌드 단계에 `NITRO_PRESET=vercel`과 `VERCEL_ENV=production`이 전달되는지 확인합니다.
3. 정상 빌드에서는 Nitro의 `vercel` preset과 `.vercel/output/functions/__server.func`가 확인됩니다.

추가 설정은 [Vercel의 TanStack Start 배포 문서](https://vercel.com/docs/frameworks/full-stack/tanstack-start)를 참고하세요.

## Storybook

저장소 Settings → Pages → Source에서 **GitHub Actions**를 선택합니다.
[Deploy Storybook](../.github/workflows/deploy-storybook.yml)은 공용 UI, Storybook 또는 관련 빌드
설정이 `main`에 반영되면 [GitHub Pages](https://yapp-admin.github.io/yapp-plus-frontend/)에 게시합니다.
정적 자산은 프로젝트 하위 경로에서 불러오도록 상대 경로를 사용합니다.
제품 앱과 독립적으로 게시하며 같은 코드로 다시 게시하려면 Actions에서 수동 실행합니다.
