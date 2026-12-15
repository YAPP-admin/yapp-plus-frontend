/** Storybook과 화면 테스트에 공급할 소모임 주차 예시입니다. */
import type { StudyActivityWeek } from './study-activity';

/** 소모임의 6주차를 이번 주로 지정하고 세 가지 도장 상태를 함께 보여줍니다. */
export const studyActivityWeeksFixture: readonly StudyActivityWeek[] = [
  { id: 'week-1', label: '1주', weekLabel: '1주차', isCurrent: false, stamp: 'done' },
  { id: 'week-2', label: '2주', weekLabel: '2주차', isCurrent: false, stamp: 'none' },
  { id: 'week-3', label: '3주', weekLabel: '3주차', isCurrent: false, stamp: 'done' },
  { id: 'week-4', label: '4주', weekLabel: '4주차', isCurrent: false, stamp: 'done' },
  { id: 'week-5', label: '5주', weekLabel: '5주차', isCurrent: false, stamp: 'done' },
  { id: 'week-6', label: '6주', weekLabel: '6주차', isCurrent: true, stamp: 'pending' },
];
