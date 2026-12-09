/** 행동 분석의 자동 수집·녹화 보호 설정을 유지합니다. */
import { expect, it } from 'vitest';
import { createPrivacyOptions } from './privacy';

it('사용하지 않는 Feature Flag와 부가 기능을 비활성화하고 개인정보를 보호한다', () => {
  const options = createPrivacyOptions();
  expect(options.advanced_disable_feature_flags).toBe(true);
  expect(options.disable_web_experiments).toBe(true);
  expect(options.disable_surveys).toBe(true);
  expect(options.disable_product_tours).toBe(true);
  expect(options.mask_all_text).toBe(true);
  expect(options.mask_all_element_attributes).toBe(true);
  expect(options.session_recording.maskAllInputs).toBe(true);
});
