/** 홈 배너의 예시 입력은 개발 전용 경로에서만 공급합니다. */
import { HomePage } from '@/pages/home';
import { NotFoundPage } from '@/pages/not-found';
import { ActivityScreen } from '../activities/activity-screen';

/** 실제 홈의 회식 선정 정책을 가정하지 않고 배너 → 기존 회식 상세 탐색만 검수합니다. */
export function HomeDiningPreview() {
  return (
    <ActivityScreen title="홈 회식 배너 미리보기">
      {import.meta.env.DEV ? (
        <HomePage dining={{ id: '1', title: '세션 뒤풀이' }} />
      ) : (
        <NotFoundPage />
      )}
    </ActivityScreen>
  );
}
