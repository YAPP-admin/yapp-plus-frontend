/** 웹 화면과 Stackflow 검수 예시의 권한별 폼 검증을 공유합니다. */
import { expect } from 'vitest';

/** 상위 fieldset의 비활성화까지 포함해 네이티브 컨트롤의 상태를 확인합니다. */
export function expectControlEnabled(control: HTMLElement, enabled: boolean) {
  if (enabled) {
    expect(control).toBeEnabled();
  } else {
    expect(control).toBeDisabled();
  }
}
