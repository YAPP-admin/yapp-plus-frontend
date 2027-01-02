import { describe, expect, it } from 'vitest';
import { nativeEasConfig } from './native-workspace-config';

describe('운영 EAS 설정 추출', () => {
  it('운영 프로필과 CLI만 기존 순서와 값으로 직렬화한다', () => {
    const source = JSON.stringify({
      cli: { version: '27.4.1' },
      build: {
        base: { node: '24.20.0' },
        development: { developmentClient: true },
        testflight: { extends: 'base', channel: 'testflight' },
        'testflight-dev': { channel: 'dev' },
      },
      submit: { testflight: {} },
    });

    expect(nativeEasConfig(source)).toBe(
      '{"build":{"base":{"node":"24.20.0"},"testflight":{"extends":"base","channel":"testflight"}},"cli":{"version":"27.4.1"}}',
    );
  });

  it('개발 프로필 변경은 운영 설정 추출에 영향을 주지 않는다', () => {
    const production = { base: { node: '24.20.0' }, testflight: { channel: 'testflight' } };
    const before = JSON.stringify({ build: { ...production, development: { node: '24' } } });
    const after = JSON.stringify({ build: { ...production, development: { node: '25' } } });

    expect(nativeEasConfig(before)).toBe(nativeEasConfig(after));
  });

  it('프로필과 CLI의 세부 형태는 검사하지 않고 기존 직렬화 방식을 유지한다', () => {
    expect(nativeEasConfig('{"build":{"base":null,"testflight":false},"cli":null}')).toBe(
      '{"build":{"base":null,"testflight":false},"cli":null}',
    );
    expect(nativeEasConfig('{"build":{}}')).toBe('{"build":{}}');
  });

  it.each(['null', '[]', '1', '"value"', '{}'])(
    '루트나 build가 객체가 아니면 거부한다: %s',
    (source) => {
      expect(() => nativeEasConfig(source)).toThrow(
        'EAS 설정의 루트와 build가 객체인지 확인하세요.',
      );
    },
  );

  it.each([null, [], 1, 'value'])('build가 객체가 아니면 거부한다: %s', (build) => {
    expect(() => nativeEasConfig(JSON.stringify({ build }))).toThrow(
      'EAS 설정의 루트와 build가 객체인지 확인하세요.',
    );
  });

  it('잘못된 JSON은 파싱 오류로 거부한다', () => {
    expect(() => nativeEasConfig('{')).toThrow(SyntaxError);
  });
});
