/** 완료된 조회 오류의 경계 전파 예외를 작은 정책 단위로 검증한다. */
import { describe, expect, it } from 'vitest';
import { ApiError } from '@yapp-plus/api';
import { shouldThrowQueryError } from './query-error-policy';

describe('shouldThrowQueryError', () => {
  it('최초 조회의 완료된 일반 오류는 경계로 전달한다', () => {
    expect(shouldThrowQueryError({ error: new Error('재조회 실패'), isFetching: false })).toBe(
      true,
    );
  });

  it.each([null, 0, [], { title: '이전 정보' }])(
    '성공 데이터가 있으면 일반 재조회 실패를 숨긴다 (%j)',
    (data) => {
      expect(
        shouldThrowQueryError({ error: new Error('갱신 실패'), isFetching: false, data }),
      ).toBe(false);
    },
  );

  it('성공 데이터가 있어도 401은 경계로 전달한다', () => {
    expect(
      shouldThrowQueryError({
        error: new ApiError(401, undefined),
        isFetching: false,
        data: '이전 값',
      }),
    ).toBe(true);
  });

  it('403은 최초 조회 실패일 때만 경계로 전달한다', () => {
    const error = new ApiError(403, undefined);
    expect(shouldThrowQueryError({ error, isFetching: false })).toBe(true);
    expect(shouldThrowQueryError({ error, isFetching: false, data: [] })).toBe(false);
  });

  it('성공 데이터가 있어도 앱이 위임한 인증 오류는 전달한다', () => {
    expect(
      shouldThrowQueryError(
        { error: new Error('인증 필요'), isFetching: false, data: [] },
        () => true,
      ),
    ).toBe(true);
  });

  it('재시도 요청이 진행 중이면 기존 콘텐츠를 유지한다', () => {
    expect(shouldThrowQueryError({ error: new Error('이전 실패'), isFetching: true })).toBe(false);
  });

  it('다음 페이지 오류는 목록의 추가 페이지 안내가 처리하게 둔다', () => {
    expect(
      shouldThrowQueryError({
        error: new Error('다음 페이지 실패'),
        isFetching: false,
        isFetchNextPageError: true,
      }),
    ).toBe(false);
  });

  it('다음 페이지 인증 오류는 상위 인증 경계로 전달한다', () => {
    expect(
      shouldThrowQueryError(
        {
          error: new Error('인증 필요'),
          isFetching: false,
          isFetchNextPageError: true,
        },
        () => true,
      ),
    ).toBe(true);
  });
});
