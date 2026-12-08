/** 회원 웹의 API 오류에 진단 정보만 연결하며 원본 오류와 인증 계약을 유지합니다. */
import '@yapp-plus/api/setup';
import { client } from '@yapp-plus/api/generated';
import { ZodError } from 'zod';

type ApiDiagnostic = {
  kind: 'http' | 'response_validation' | 'request_validation' | 'request';
  method: string;
  endpoint: string;
  status?: number;
  issueCount?: number;
  issues?: string[];
};

// 오류 수명에 맞춰 해제되며 응답 본문·요청 객체는 보관하지 않습니다.
const diagnostics = new WeakMap<Error, ApiDiagnostic>();

/** Sentry 초기화 시 한 번 등록합니다. 반환 함수는 등록한 인터셉터만 해제합니다. */
export function installApiDiagnostics() {
  const id = client.interceptors.error.use((error, response, _request, options) => {
    if (!(error instanceof Error)) {
      return error;
    }
    const validation = error instanceof ZodError;
    let kind: ApiDiagnostic['kind'] = 'request';
    if (response && !response.ok) {
      kind = 'http';
    } else if (validation) {
      kind = response ? 'response_validation' : 'request_validation';
    }
    diagnostics.set(error, {
      kind,
      method: options.method ?? 'UNKNOWN',
      // SDK의 경로 템플릿을 사용하므로 path 파라미터·query·origin은 포함하지 않습니다.
      endpoint: options.url.split(/[?#]/)[0] ?? '/api/:path',
      status: response?.status,
      ...(validation
        ? {
            issueCount: error.issues.length,
            issues: error.issues
              .slice(0, 10)
              .map(
                ({ code, path }) =>
                  `${code}: ${path.map((part) => String(part)).join('.') || '(root)'}`,
              ),
          }
        : {}),
    });
    return error;
  });
  return () => client.interceptors.error.eject(id);
}

/** 공통 전송 필터에서만 읽으며 일반 오류와 정적 콘텐츠 오류에는 API 정보를 만들지 않습니다. */
export function getApiDiagnostic(error: unknown) {
  return error instanceof Error ? diagnostics.get(error) : undefined;
}
