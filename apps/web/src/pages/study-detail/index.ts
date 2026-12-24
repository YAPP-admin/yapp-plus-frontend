/** 소모임 상세를 조합하는 상위 화면에 표시 계약과 본문을 제공합니다. */
export { studyDetailFixture } from './model/study-detail.fixture';
export type { StudyDetail, StudyDetailTab } from './model/study-detail';
export {
  currentStudyWeek,
  toStudyActivity,
  toCertificationPost,
  toCertificationComments,
  type StudyActivityWeek,
  type StudyCertificationPost,
} from './model/study-activity';
export {
  StudyDetailHeader,
  StudyDetailPage,
  type StudyDetailPageProps,
} from './ui/study-detail-page';
export { StudyDetailLoading, StudyCertLoading } from './ui/study-detail-loading';
export { StudyActivity, StudyActivityLoading, type StudyActivityProps } from './ui/study-activity';

/** 개발 검수와 Storybook에서 동일한 초기 주차와 게시물을 사용합니다. */
export {
  studyActivityWeeksFixture,
  studyActivityPostsFixture,
} from './model/study-activity.fixture';
export { StudyCertDetail, StudyCertHeader } from './ui/study-cert-detail';
export { useStudyCertDelete } from './model/use-study-cert-delete';
