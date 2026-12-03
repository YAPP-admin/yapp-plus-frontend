# 단계별 검증 안내

## 준비

Node·pnpm은 mise.toml/lock의 고정 버전을 사용한다. 루트 명령은 아래와 같다.

```sh
mise exec -- pnpm install --frozen-lockfile
mise exec -- node --run check
mise exec -- node --run build
mise exec -- node --run expo:doctor
```

check는 기본 게이트다. build는 앱·빌드 설정 변경 시, expo:doctor는 모바일 설정·의존성 변경 시 실행한다.
실제 외부 배포 전 [준비 상태](readiness.md)의 해당 단계 항목을 해소하고 결과를 기록한다.

## 검증 시나리오

| 단계 | 시나리오와 기대 결과                                                                                                  |
| ---- | --------------------------------------------------------------------------------------------------------------------- |
| 0    | 문서 링크·환경 매핑·배포 증거·변경량 확인. 외부 준비 미확인을 구분한다.                                               |
| 1    | 웹·어드민은 main에서만 실행, 실행 시점 SHA 배포·기록. 모바일 IPA 출처 일치. 운영 웹은 병합만으로 변경 없음.           |
| 2    | 세 앱의 요청 origin, 잘못된 조합·누락 거부. EAS Build/OTA 설정 일치.                                                  |
| 2    | 동일 설정 cache hit, dev→prd 및 공개 값 변경 cache miss. 전체 secret export·plist 잔존 없음.                          |
| 3    | CF/Vercel 빌드, 로그인·주요 화면 직접 URL/새로고침·정적 파일 확인. 기존 세션 유지.                                    |
| 4    | 영향 앱 배포, Preview URL/SHA 일치, PR 종료 정리·경합 방지. CORS·외부 인증 도메인 확인.                               |
| 5    | 두 앱 동시 설치, 로그인·웹뷰·푸시·OTA 분리. TestFlight APNs production. 증거 전 자동화 꺼짐.                          |
| 6    | 개발·운영별 기준선으로 무관/JS/에셋/native/runtime/설정 변경 검증. 기준선 없음/조회 실패 구분. 같은 버전 native 거부. |
| 6    | 빌드 실패 OTA 우회 금지. 중복·오래된 제출 차단, 같은 IPA 재개. 업로드·처리·설치 상태 기록.                            |
| 7    | KST 날짜 경계·동일 분 suffix·기록 재시도·tag 실패 복구. 이전 웹/동일 runtime OTA 복구.                                |

회귀 테스트는 해당 검증 함수를 대상으로 하며 외부 라이브러리 내부 구현을 복제하지 않는다.
결과에 SHA·환경·실행 링크·새 실행/캐시·자동/실기기 구분을 남긴다. 비밀·개인 정보는 제외한다.

## 0단계 실행 결과

- 고정 버전의 frozen install 성공. lockfile 변경 없음.
- `mise exec -- node --run check` 통과. format은 새 실행이며 lint 7개·typecheck 7개·test 5개 task는
  모두 공유 Turbo 캐시를 재사용했다. 테스트를 이번 단계에서 새로 실행한 결과로 해석하지 않는다.
- 변경 문서의 포맷·상대 링크·공백 검사를 새로 실행해 통과했다. 추가 445줄·삭제 0줄로 분리는 불필요하다.
- 앱·빌드·모바일 설정 변경이 없어 build와 expo:doctor는 미실행이다.
- 외부 배포·실기기 검증은 미실행이다. 준비 상태 확인은 읽기 전용 조회와 사용자 답변에 한정한다.
