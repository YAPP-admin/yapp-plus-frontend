import { expect, it, vi } from 'vitest';
import { stackflowConfig } from './stack';

vi.hoisted(() => {
  vi.stubEnv('DEV', false);
});

it.skipIf(!MOIM_PREVIEW_BUILD_ENABLED)('개발 웹 빌드는 모임 검수 경로를 등록한다', () => {
  const names = stackflowConfig.activities.map(({ name }) => name);
  expect(names).toEqual(
    expect.arrayContaining([
      'MoimPreview',
      'FlashDetail',
      'StudyDetail',
      'StudyCertCompose',
      'StudyCertDetail',
      'StudyCertEdit',
      'StudyDetailPreview',
      'StudyCertComposePreview',
      'StudyCertDetailPreview',
      'StudyCertEditPreview',
    ]),
  );
});
