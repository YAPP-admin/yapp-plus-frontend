/** 웹에서 공통으로 사용하는 한국 날짜·시간 변환과 표시 형식을 제공합니다. */
const koreanDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const koreanWeekday = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  weekday: 'short',
});

const koreanClock = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export function koreanDateString(now: number): string {
  return koreanDate.format(new Date(now));
}

/** 한국 날짜·시간 입력을 타임스탬프로 변환할 수 없을 때 발생합니다. */
export class InvalidKoreanDateTimeError extends Error {
  override readonly name = 'InvalidKoreanDateTimeError';
}

function readTimestamp<T>(date: string, time: string, onInvalid: (message: string) => T) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(time)) {
    return onInvalid('올바르지 않은 날짜 또는 시간입니다.');
  }
  const timestamp = Date.parse(`${date}T${time}+09:00`);

  if (!Number.isFinite(timestamp) || koreanDateString(timestamp) !== date) {
    return onInvalid('올바르지 않은 날짜입니다.');
  }

  return timestamp;
}

/** 유효하지 않은 입력은 undefined로 반환해 폼 검증에서 처리할 수 있게 합니다. */
export function parseKoreanTimestamp(date: string, time = '00:00'): number | undefined {
  return readTimestamp(date, time, () => undefined);
}

export function koreanTimestamp(date: string, time = '00:00'): number {
  return readTimestamp(date, time, (message) => {
    throw new InvalidKoreanDateTimeError(message);
  });
}

/** YYYY-MM-DD를 한국 시간 기준 YYYY.MM.DD (요일)로 표시합니다. */
export function formatKoreanDate(date: string): string {
  const weekday = koreanWeekday.format(koreanTimestamp(date));

  return `${date.replaceAll('-', '.')} (${weekday})`;
}

/** 밀리초 타임스탬프를 한국 시간 기준 YYYY.MM.DD (요일) HH:mm으로 표시합니다. */
export function formatKoreanDateTime(timestamp: number): string {
  return `${formatKoreanDate(koreanDateString(timestamp))} ${koreanClock.format(timestamp)}`;
}

export function formatKoreanTime(time: string): string {
  koreanTimestamp('2000-01-01', time);
  const hour = Number(time.slice(0, 2));
  const minute = Number(time.slice(3, 5));

  return `${hour < 12 ? '오전' : '오후'} ${hour % 12 || 12}시${minute ? ` ${minute}분` : ''}`;
}

export function nextKoreanMidnight(date: string): number {
  return koreanTimestamp(date) + 86_400_000;
}
