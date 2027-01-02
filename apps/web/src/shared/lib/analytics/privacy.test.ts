/** 행동 분석의 자동 수집·녹화 보호 설정을 유지합니다. */
import { expect, it } from 'vitest';
import { createPrivacyOptions, stripAnalyticsUrl } from './privacy';

it.each(['gathering-post-uploads', 'attendance/team'])(
  '비공개 사진 경로(%s)와 서명을 수집하지 않는다',
  (dir) => {
    const path = `https://storage.test/${dir}/private-photo`;
    expect(stripAnalyticsUrl(`${path}?X-Amz-Signature=private`)).toBe('');
    expect(stripAnalyticsUrl(path)).toBe('');
    expect(stripAnalyticsUrl('https://api.test/other?x=1')).toBe('https://api.test/other');
  },
);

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

it('공개 표시한 요소의 직접 텍스트만 공개하고 비공개 영역은 보호한다', () => {
  const mask = createPrivacyOptions().session_recording.maskTextFn;
  const button = document.createElement('button');
  button.setAttribute('data-analytics-public', '');
  const child = document.createElement('span');
  button.append(child);
  expect(mask('확인', button)).toBe('확인');
  expect(mask('홍길동', child)).toBe('***');
  button.setAttribute('data-analytics-private', '');
  expect(mask('확인', button)).toBe('**');
  expect(mask('홍길동', undefined)).toBe('***');
  const input = document.createElement('input');
  input.setAttribute('data-analytics-public', '');
  expect(mask('홍길동', input)).toBe('***');
});
