/** 주차별 도장 입력과 접근 가능한 표시를 검증합니다. */
import { render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { studyActivityWeeksFixture } from '../model/study-activity.fixture';
import { StudyActivity } from './study-activity';

it('입력 순서와 독립적인 도장 상태를 표시하고 주차 선택 기능을 제공하지 않는다', () => {
  render(<StudyActivity weeks={studyActivityWeeksFixture} />);
  const items = within(screen.getByRole('list')).getAllByRole('listitem');
  expect(items).toHaveLength(6);
  expect(items[0]).toHaveTextContent('1주 활동 인증 완료');
  expect(items[1]).toHaveTextContent('2주 활동 인증 없음');
  expect(items[5]).toHaveTextContent('이번 주 6주차 활동 인증 대기');
  expect(screen.queryByRole('button')).toBeNull();
  expect(screen.getByRole('list').querySelector('[tabindex]')).toBeNull();
});

it('이번 주에 완료 도장을 입력해도 이번 주 강조를 유지한다', () => {
  render(
    <StudyActivity
      weeks={studyActivityWeeksFixture.map((week) =>
        week.isCurrent ? { ...week, stamp: 'done' } : week,
      )}
    />,
  );
  expect(screen.getByText('이번 주').parentElement).toHaveTextContent(
    '이번 주 6주차 활동 인증 완료',
  );
});
