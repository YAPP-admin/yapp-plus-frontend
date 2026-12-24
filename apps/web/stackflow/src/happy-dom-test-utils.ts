/** Stackflow 테스트의 happy-dom 작업 정리에 사용할 객체 형태를 검사합니다. */
export function isAbortable(value: unknown): value is { abort(): unknown } {
  return value instanceof Object && 'abort' in value && typeof value.abort === 'function';
}
