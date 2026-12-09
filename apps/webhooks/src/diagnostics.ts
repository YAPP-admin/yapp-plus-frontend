// 외부 이벤트에서 알림에 필요한 진단 정보만 제한적으로 추출합니다.
import { z } from 'zod';

const methods = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']);
const exceptionSchema = z.object({
  values: z
    .array(
      z.object({
        type: z.string().optional(),
        stacktrace: z
          .object({
            frames: z
              .array(
                z.object({
                  in_app: z.boolean().optional(),
                  filename: z.string().optional(),
                  lineno: z.number().int().positive().optional(),
                }),
              )
              .optional(),
          })
          .optional(),
      }),
    )
    .optional(),
});

function relativePath(value: string | undefined) {
  if (!value?.startsWith('/') || value.startsWith('//')) {
    return undefined;
  }
  return value.split(/[?#]/, 1)[0];
}

export function extractDiagnostics(tags: [string, string][] | undefined, exception: unknown) {
  const getTag = (name: string) => tags?.find(([key]) => key === name)?.[1];
  const screen = relativePath(getTag('screen'));
  const endpoint = relativePath(getTag('api_endpoint'));
  const candidateMethod = getTag('api_method');
  const method = candidateMethod && methods.has(candidateMethod) ? candidateMethod : undefined;
  const candidateStatus = getTag('http_status');
  const status =
    candidateStatus && /^[1-5]\d\d$/.test(candidateStatus) ? candidateStatus : undefined;
  const values = exceptionSchema.safeParse(exception).data?.values;
  const last = values?.at(-1);
  const errorType =
    last?.type && /^[A-Za-z_$][A-Za-z0-9_.$]{0,79}$/.test(last.type) ? last.type : undefined;
  const frame = last?.stacktrace?.frames?.reduce<
    (typeof last.stacktrace.frames)[number] | undefined
  >((found, item) => (item.in_app === true && item.filename ? item : found), undefined);
  const filename = frame?.filename?.split(/[?#]/, 1)[0]?.split(/[\\/]/).at(-1);
  const location =
    filename && /^[A-Za-z0-9_.-]{1,120}\.(?:[cm]?[jt]sx?)$/.test(filename)
      ? `${filename}${frame?.lineno ? `:${frame.lineno}` : ''}`
      : undefined;
  return {
    ...(screen ? { screen } : {}),
    ...(endpoint ? { endpoint } : {}),
    ...(method ? { method } : {}),
    ...(status ? { status } : {}),
    ...(errorType ? { errorType } : {}),
    ...(location ? { location } : {}),
  };
}
