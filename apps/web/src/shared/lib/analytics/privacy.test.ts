/** Flag를 사용할 때도 기존 자동 수집·녹화 보호 설정을 유지합니다. */
import { expect, it } from 'vitest';
import { createPrivacyOptions } from './privacy';

it('Feature Flag 조회를 허용하고 다른 개인정보 보호 설정은 유지한다', () => {
  const options = createPrivacyOptions();
  expect(options).not.toHaveProperty('advanced_disable_feature_flags', true);
  expect(options.disable_web_experiments).toBe(true);
  expect(options.disable_surveys).toBe(true);
  expect(options.disable_product_tours).toBe(true);
  expect(options.mask_all_text).toBe(true);
  expect(options.mask_all_element_attributes).toBe(true);
  expect(options.session_recording.maskAllInputs).toBe(true);
});
