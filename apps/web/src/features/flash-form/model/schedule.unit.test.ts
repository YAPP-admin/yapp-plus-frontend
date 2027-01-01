/** COM-04의 필수 입력과 정원, 한국 시간 기준 모집 마감 오류의 필드 경로를 검증합니다. */
import { expect, it } from 'vitest';
import {
  createFlashRecruitmentDraftSchema,
  createFlashScheduleDraftSchema,
  getFlashStartTime,
} from './schedule';

const now = () => Date.parse('2026-12-31T09:00:00Z');
const recruitment = {
  recruitmentDeadlineDate: '2026-12-31',
  recruitmentDeadlineTime: '19:00',
  capacity: '2',
};
const draft = {
  ...recruitment,
  startsDate: '2026-12-31',
  startsTime: '19:00',
  timeUndecided: false,
  openChatUrl: '',
};
const schedule = createFlashScheduleDraftSchema(now);

it('빈 필수값만 오류로 표시하고 시작 시각과 링크는 비워 둘 수 있다', () => {
  const result = schedule.safeParse({
    startsDate: '',
    startsTime: '',
    timeUndecided: false,
    openChatUrl: '',
    recruitmentDeadlineDate: '',
    recruitmentDeadlineTime: '',
    capacity: '',
  });
  expect(result.error?.issues.map(({ path }) => path[0])).toEqual([
    'recruitmentDeadlineDate',
    'recruitmentDeadlineTime',
    'capacity',
    'startsDate',
  ]);
});

it('존재하지 않는 날짜와 분 단위가 아닌 시작 시각을 거부한다', () => {
  const result = schedule.safeParse({ ...draft, startsDate: '2026-02-29', startsTime: '19:00:00' });
  expect(result.error?.issues.map(({ path }) => path[0])).toEqual(['startsDate', 'startsTime']);
});

it.each(['1', '31', '2.5', '2명', '2e1'])('정원 %s 입력에는 정원 오류만 표시한다', (capacity) => {
  const result = schedule.safeParse({ ...draft, capacity });
  expect(result.error?.issues.map(({ path }) => path[0])).toEqual(['capacity']);
});

it('정원 양 끝값과 시작 시각 마감을 허용하고 링크 원문을 보존한다', () => {
  expect(schedule.parse(draft)).toEqual(draft);
  const linked = { ...draft, capacity: '30', openChatUrl: 'example.com/chat' };
  expect(schedule.parse(linked)).toEqual(linked);
});

it.each(['17:59', '18:00', '19:01'])(
  '현재 시각 이하거나 시작 시각을 넘긴 추가 모집 마감 %s를 거부한다',
  (recruitmentDeadlineTime) => {
    const reopen = createFlashRecruitmentDraftSchema(draft, now);
    const result = reopen.safeParse({ ...recruitment, recruitmentDeadlineTime });

    expect(result.error?.issues[0]?.path).toEqual(['recruitmentDeadlineTime']);
  },
);

it.each([
  { ...draft, startsTime: '' },
  { ...draft, timeUndecided: true },
])('시작 시각 미정이면 한국 자정 직전까지 허용한다 ($timeUndecided, "$startsTime")', (start) => {
  expect(getFlashStartTime(start)).toBeNull();
  expect(schedule.parse({ ...start, recruitmentDeadlineTime: '23:59' }).startsTime).toBe(
    start.startsTime,
  );
  const result = schedule.safeParse({
    ...start,
    recruitmentDeadlineDate: '2027-01-01',
    recruitmentDeadlineTime: '00:00',
  });
  expect(result.error?.issues[0]?.path).toEqual(['recruitmentDeadlineDate']);
});

it('검증할 때마다 현재 시각을 읽고 정원 형식 오류가 있어도 마감 오류를 함께 표시한다', () => {
  let current = now();
  const schema = createFlashScheduleDraftSchema(() => current);
  expect(schema.safeParse(draft).success).toBe(true);
  current = Date.parse('2026-12-31T10:00:00Z');
  expect(
    schema.safeParse({ ...draft, capacity: 'abc' }).error?.issues.map(({ path }) => path[0]),
  ).toEqual(['capacity', 'recruitmentDeadlineTime']);
});
