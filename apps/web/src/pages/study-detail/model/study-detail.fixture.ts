/** 개발 검수와 Storybook, 화면 테스트에서 사용하는 가상 소모임입니다. */
import type { StudyDetail } from './study-detail';
import coverUrl from './study-cover.png';

/** 시안과 같은 직군·기수를 사용하며 실제 회원 정보는 포함하지 않습니다. */
export const studyDetailFixture = {
  id: 'preview-study',
  title: 'iOS 아키텍처 소모임',
  coverUrl,
  description: 'TCA로 사이드 프로젝트를 리팩터링해요',
  participants: [
    { id: 'leader', name: '정야뿌', position: 'MOBILE', generation: 33, isLeader: true },
    { id: 'member-1', name: '최야뿌', position: 'MOBILE', generation: 33, isLeader: false },
    { id: 'member-2', name: '이야뿌', position: 'MOBILE', generation: 32, isLeader: false },
    { id: 'member-3', name: '강야뿌', position: 'WEB', generation: 33, isLeader: false },
  ],
  recruitment: 'open',
  inquiry: '참여하고 싶다면 모임장에게 문의해 주세요.',
} satisfies StudyDetail;
