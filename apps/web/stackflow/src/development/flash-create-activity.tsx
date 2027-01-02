/** 개발 앱에서만 실제 번개를 생성하고 생성 화면을 새 상세로 교체합니다. */
import { useActivity, useFlow } from '@stackflow/react';
import { useNativeAuthSession } from '@/features/auth';
import { FlashCreatePage } from '@/pages/flash-create';
import { ErrorState } from '@/shared/ui/error-state';
import { ActivityScreen } from '../activities/activity-screen';
import { useCreateFlash } from './use-create-flash';

/** 세션이 바뀌면 작성 중인 입력과 업로드 참조를 함께 폐기합니다. */
export function FlashCreateActivity() {
  const { phase, session } = useNativeAuthSession();
  const { isRoot } = useActivity();
  const flow = useFlow();

  function back() {
    if (isRoot) {
      flow.replace('Tabs', { initialTab: 'community', communityTab: 'moim' });
    } else {
      flow.pop();
    }
  }

  return (
    <ActivityScreen title="번개 만들기">
      {phase === 'SIGNED_IN' && session ? (
        <CreateForm key={JSON.stringify([session.userId, session.sessionId])} onBack={back} />
      ) : (
        <ErrorState
          variant="page"
          title="번개를 만들 수 없어요"
          description="YAPP+ 앱에 로그인한 후 다시 시도해 주세요."
          retryLabel="뒤로가기"
          onRetry={back}
        />
      )}
    </ActivityScreen>
  );
}

function CreateForm({ onBack }: { onBack: () => void }) {
  const { isActive } = useActivity();
  const flow = useFlow();
  const submission = useCreateFlash(isActive, (impromptuId) => {
    flow.replace('FlashDetail', { impromptuId });
  });

  return <FlashCreatePage {...submission} onCancel={onBack} />;
}
