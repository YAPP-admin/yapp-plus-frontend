/** 소모임 현황과 주차 인증 글이 함께 쓰는 조회 오류 안내입니다. */
import { ActionButton } from '@yapp-plus/ui';
import { LogoutButton } from '~/shared/ui/logout-button';
import { getGatheringError } from '../model/gathering-display';
import * as styles from './gathering-detail-page.css';

/** 재시도로 해결할 수 있는 오류에만 onRetry를 연결하고, 그때 retryMessage를 표시합니다. */
export function GatheringErrorNotice({
  error,
  retryMessage,
  onRetry,
}: {
  error: unknown;
  retryMessage: string;
  onRetry: () => void;
}) {
  const { message, action } = getGatheringError(error);

  return (
    <div role="alert" className={styles.error}>
      <p>{action === 'retry' ? retryMessage : message}</p>
      {action === 'retry' && (
        <ActionButton variant="neutralWeak" onClick={onRetry}>
          다시 시도
        </ActionButton>
      )}
      {action === 'login' && <LogoutButton />}
    </div>
  );
}
