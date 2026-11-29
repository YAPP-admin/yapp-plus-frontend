# 2a-2단계: 웹·어드민 Doppler 연결

검토 base는 `DongjaJ/cloudflare-admin-webview-deploy`의 `7147bf44`다.
사용자 리뷰에 따라 커스텀 Doppler 스크립트·관련 테스트와 Vite 설정 검사를 제거했다.
모바일 Firebase 조합·EAS 동기화·plist 전달은 다음 단위에 남긴다.

## 현재 구성

- GitHub Actions는 공식 `dopplerhq/cli-action@v4` 설치 후 `doppler run -- ...`을 사용한다.
  Action은 commit SHA로 고정하며 CLI 버전은 공식 Action의 설치 정책을 따른다.
  사용자 리뷰에 따라 mise 실행기·공개 키 분기·only-secrets·자격 제거 wrapper를 없앴다.
- CI의 `DOPPLER_TOKEN_DEV`, 운영 배포의 `DOPPLER_TOKEN_PRD` service token이 각각 config를 선택한다.
  같은 저장소 PR·main CI에 적용하며 외부 fork는 기존처럼 secret 없는 공개 개발 설정으로 검증한다.
- 로컬 개발은 로그인 자격을 사용하므로 `--project yapp-plus --config dev`를 명시한다.
- 통합 프로젝트 `yapp-plus`의 dev/prd에 `VITE_API_BASE_URL`을 직접 저장하고 `VITE_APP_ENV`는 삭제했다.
  기존 `API_BASE_URL`은 준비 단계 값으로 보존하지만 웹·어드민에서 참조하지 않는다.
- 어드민 키 3개는 통합 프로젝트에 복사되어 있으며 원본과 일치한다. 기존 web 프로젝트는
  API 역할이 반대여서 복사하지 않았다. 확정한 운영 44nk4mnqi7·개발 vko4mtd7l4 매핑을 유지한다.
  기존 `yapp-plus-web`·`yapp-plus-admin` 프로젝트는 전환 검증 전까지 유지한다.
- config를 프로세스에 직접 주입하며 앱별 키 선별은 하지 않는다. 브라우저 공개 값은 `VITE_`
  이름을 사용한다. Firebase plist·서명 등 비밀 값에는 이 접두사를 사용하지 않는다.
- 앱 초기화에서 `VITE_API_BASE_URL`을 API client에 직접 주입하고 Turbo 캐시 입력에 포함한다.
  별도 환경 변수와 하드코딩한 URL 비교는 제거했다. 생성 SDK는 수정하지 않는다.
  Vite 설정의 검사와 커스텀 스크립트·관련 테스트는 제거했다.
- Vercel은 프로젝트 설정을 가져온 뒤 Doppler 환경에서 기존 prebuilt 빌드를 수행한다.
  프로젝트·주소와 수동 배포 정책은 유지한다.

## 실행

```sh
mise exec -- node --run dev:web
mise exec -- node --run dev:admin
doppler run --project yapp-plus --config dev -- node --run build
```

로컬 운영 설정 검증은 config를 prd로 바꾼다. GitHub에서는 해당 config의 service token을
`DOPPLER_TOKEN`에 전달하고 `doppler run -- node --run build`로 실행한다.

## 준비·복구

GitHub 저장소 secret `DOPPLER_TOKEN_DEV`와 `DOPPLER_TOKEN_PRD`를 사용한다.
각각 해당 config만 읽을 수 있는 service token을 사용한다. 사용자가 두 Secret을 등록했고
저장소 목록에서 이름을 확인했다. 토큰 값·권한은 실제 CI 실행 전이므로 검증하지 않았다.
기존 Vercel 공개 값과의 실제 비교, 서비스 토큰 권한, 배포·로그인·운영 세션 검증도 남아 있다.

운영 전환 장애는 이전 정상 배포로 복구한다. 코드 연결을 되돌릴 때는 앱 초기화·CLI 명령을
함께 이전 버전으로 되돌린다. 기존 설정과 원본 프로젝트는 유지한다. 원본 web config의 이름은 현재 운영·개발 역할과 반대이므로
복구 시 config 이름만 보고 선택하지 않고 실제 API 주소를 확인한다.

## 검증

- dev/prd API 값·어드민 키 일치와 환경 변수 삭제를 실제 재조회로 확인했다.
- 전체 `node --run check` 통과: lint·typecheck는 각각 7개 캐시 재사용,
  테스트는 3개 새 실행/2개 캐시 재사용이다. 포맷·Actionlint·공백 검사도 통과했다.
- 전체 `node --run build` 통과: 웹·어드민·Storybook 모두 새 실행이다.
- 실제 운영 배포와 CI service token 검증은 미실행이다. 모바일 설정·의존성 변경은 없어
  expo:doctor는 이번 리뷰에서 실행하지 않았다.

삭제한 스크립트의 과거 테스트 성공은 현재 검증 근거로 삼지 않는다. 앞서 간헐적으로 실패한
공지 상세 401 로그인 전환은 [후속 과제](web-test-followup.md)로 유지하며 해결됐다고 판단하지 않는다.

## 근거

- [Doppler CLI](https://docs.doppler.com/docs/cli)

빌드는 통합 프로젝트의 개발 설정을 실제 주입해 실행했다.
