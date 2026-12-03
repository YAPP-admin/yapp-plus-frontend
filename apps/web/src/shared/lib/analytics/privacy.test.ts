/** SDK에 넘기는 마스킹 콜백이 개인정보를 제거하고 고정 문구만 유지하는지 검증합니다. */
import { expect, it } from 'vitest';
import { createPrivacyOptions, redactAnalyticsEvent, stripAnalyticsUrl } from './privacy';

it.each([
  ['https://app.test/notices/1?token=secret#phone', 'https://app.test/notices/1'],
  ['https://name:password@app.test/path?q=secret', 'https://app.test/path'],
  ['data:text/plain,secret', ''],
  ['blob:https://app.test/private-photo', ''],
  ['not a url', ''],
])('URL에서 인증 정보·query·hash를 제거한다', (input, expected) => {
  expect(stripAnalyticsUrl(input)).toBe(expected);
});

it('자동 이벤트와 최초 방문의 중첩 URL을 정리하고 DOM 원문·제목을 제외한다', () => {
  const event = {
    uuid: 'test-event',
    event: '$autocapture',
    properties: {
      $current_url: 'https://app.test/?token=secret#phone',
      $title: '개인 이름',
      $el_text: '010-0000-0000',
      $elements_chain: 'button:attr__title="개인 이름"',
      $elements: [{ tag_name: 'button', attr__title: '개인 이름' }],
      $event_type: 'click',
      $set_once: { $initial_current_url: 'https://app.test/?email=private#secret' },
    },
    $set: { $initial_referrer: 'https://referrer.test/?token=secret' },
  };
  const cleaned = redactAnalyticsEvent(event);
  expect(cleaned).toMatchObject({
    properties: {
      $current_url: 'https://app.test/',
      $event_type: 'click',
      $set_once: { $initial_current_url: 'https://app.test/' },
    },
    $set: { $initial_referrer: 'https://referrer.test/' },
  });
  expect(JSON.stringify(cleaned)).not.toMatch(/secret|개인 이름|010-0000/);
  expect(event.properties.$title).toBe('개인 이름');
});

it('모든 입력과 텍스트는 숨기고 명시한 메뉴의 고정 문구만 노출한다', () => {
  const options = createPrivacyOptions(['홈']).session_recording;
  const menu = document.createElement('span');
  menu.dataset.analyticsPublic = '홈';
  expect(options.maskTextFn('홈', menu)).toBe('홈');
  expect(options.maskTextFn('개인 이름', menu)).not.toContain('개인 이름');
  expect(options.maskTextFn('홈', document.createElement('span'))).not.toBe('홈');
  expect(options.maskInputFn('010-0000-0000')).not.toContain('010');
  menu.dataset.analyticsPublic = '개인 이름';
  expect(options.maskTextFn('개인 이름', menu)).not.toContain('개인 이름');
});

it('동적 속성·링크·인라인 스타일은 숨기고 정적인 CSS 클래스만 유지한다', () => {
  const { maskAttributeFn } = createPrivacyOptions().session_recording;
  for (const name of ['title', 'aria-label', 'href', 'src', 'value', 'data-name', 'style']) {
    expect(maskAttributeFn(name, 'private-value')).toBe('');
  }
  expect(maskAttributeFn('class', 'layout_shell__abc language-private')).toBe('layout_shell__abc');
});

it('이미지·파일·임베드·명시적 비공개 요소의 전체 하위 트리를 차단한다', () => {
  const { blockSelector } = createPrivacyOptions().session_recording;
  for (const tag of ['img', 'video', 'audio', 'canvas', 'iframe', 'object', 'embed', 'select']) {
    expect(document.createElement(tag).matches(blockSelector)).toBe(true);
  }
  const input = document.createElement('input');
  input.type = 'file';
  expect(input.matches(blockSelector)).toBe(true);
  const privateContent = document.createElement('div');
  privateContent.dataset.analyticsPrivate = '';
  expect(privateContent.matches(blockSelector)).toBe(true);
});

it('녹화 URL도 정리하고 네트워크 본문·헤더·콘솔·캔버스·오류 수집을 끈다', () => {
  const options = createPrivacyOptions();
  expect(
    options.session_recording.maskCapturedNetworkRequestFn({
      name: 'https://app.test/?token=secret#phone',
      startTime: 0,
      duration: 1,
      entryType: 'navigation',
      requestHeaders: { authorization: 'secret' },
      requestBody: 'private body',
    }),
  ).toEqual({ name: 'https://app.test/', startTime: 0, duration: 1, entryType: 'navigation' });
  expect(options).toMatchObject({
    mask_all_text: true,
    mask_all_element_attributes: true,
    capture_exceptions: false,
    capture_performance: false,
    enable_recording_console_log: false,
    session_recording: {
      maskAllInputs: true,
      maskTextSelector: '*',
      recordHeaders: false,
      recordBody: false,
      captureCanvas: { recordCanvas: false },
      recordCrossOriginIframes: false,
    },
  });
});
