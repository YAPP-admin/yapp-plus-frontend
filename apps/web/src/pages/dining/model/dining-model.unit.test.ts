/** 회식 목록·상세의 조사 마감을 한국 날짜 경계에서 검증합니다. */
import { describe, expect, it } from 'vitest';
import { koreanTimestamp } from '@/shared/lib/korean-date-time';
import { getDiningDeadline } from './dining-model';

describe('회식 조사 마감', () => {
  it('한국 달력일을 사용해 D-day와 마감을 구분한다', () => {
    const deadline = koreanTimestamp('2026-03-20', '23:59');
    expect(getDiningDeadline(deadline, koreanTimestamp('2026-03-19', '23:59:59'))).toEqual({
      status: 'open',
      label: 'D-1',
    });
    expect(getDiningDeadline(deadline, koreanTimestamp('2026-03-20', '00:00'))).toEqual({
      status: 'open',
      label: 'D-day',
    });
    expect(getDiningDeadline(deadline, deadline)).toEqual({ status: 'closed', label: '투표 마감' });
  });
});
