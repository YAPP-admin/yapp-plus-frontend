/** Storybook과 화면 테스트에 공급할 소모임 주차 예시입니다. */
import { getPositionProfileImage } from '@/shared/lib/position-profile-image';
import type { StudyActivityWeek, StudyCertificationPost } from './study-activity';

/** 소모임의 6주차를 이번 주로 지정하고 세 가지 도장 상태를 함께 보여줍니다. */
export const studyActivityWeeksFixture: readonly StudyActivityWeek[] = [
  { id: 'week-1', label: '1주', weekLabel: '1주차', isCurrent: false, stamp: 'done' },
  { id: 'week-2', label: '2주', weekLabel: '2주차', isCurrent: false, stamp: 'none' },
  { id: 'week-3', label: '3주', weekLabel: '3주차', isCurrent: false, stamp: 'done' },
  { id: 'week-4', label: '4주', weekLabel: '4주차', isCurrent: false, stamp: 'done' },
  { id: 'week-5', label: '5주', weekLabel: '5주차', isCurrent: false, stamp: 'done' },
  { id: 'week-6', label: '6주', weekLabel: '6주차', isCurrent: true, stamp: 'pending' },
];

/** 실제 회원 정보 없이 현재 주와 지난 주에 기록이 있는 예시입니다. */
export const studyActivityPostsFixture = [
  {
    id: 'post-6',
    kind: 'certification',
    studyId: 'preview-study',
    weekId: 'week-6',
    weekLabel: '6주차',
    author: { name: '최야뿌', profileImageSrc: getPositionProfileImage('MOBILE') },
    createdAtLabel: '04.08 (수) 22:40',
    body: '함께 읽고 리팩터링한 코드를 리뷰했어요.',
    photos: [{ src: '/images/home/team-session-sample-photo.png', alt: '활동 현장' }],
    likeCount: 4,
    commentCount: 3,
    isMine: false,
    canEdit: false,
    canDelete: false,
  },
  {
    id: 'post-5',
    kind: 'certification',
    studyId: 'preview-study',
    weekId: 'week-5',
    weekLabel: '5주차',
    author: { name: '정야뿌', profileImageSrc: getPositionProfileImage('MOBILE') },
    createdAtLabel: '04.01 (수) 22:10',
    body: '의존성 주입 방식을 비교해 봤어요.',
    photos: [{ src: '/images/home/team-session-sample-photo.png', alt: '활동 현장' }],
    likeCount: 5,
    commentCount: 2,
    isMine: true,
    canEdit: true,
    canDelete: true,
  },
] satisfies readonly [StudyCertificationPost, StudyCertificationPost];
