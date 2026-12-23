/** 뒤풀이 수정 화면입니다. 상세를 조회해 생성 폼을 수정 모드로 채우고, 시작한 뒤풀이는 수정을 막습니다. */
import { useQuery } from '@tanstack/react-query';
import { diningDetailQueryOptions, getAfterpartyApiErrorMessage } from '../model/dining-api';
import { DiningForm } from './dining-create-page';
import { DetailError } from './dining-detail-page';
import * as styles from './dining-detail-page.css';

/** `diningId`가 양의 정수가 아니면 조회하지 않고 찾을 수 없음 안내를 표시합니다. */
export function DiningEditPage({ diningId }: { diningId: string }) {
  const afterpartyId = Number(diningId);

  if (!Number.isInteger(afterpartyId) || afterpartyId <= 0) {
    return <DetailError message="뒤풀이 정보를 찾을 수 없어요." />;
  }

  return <DiningEditContent afterpartyId={afterpartyId} />;
}

function DiningEditContent({ afterpartyId }: { afterpartyId: number }) {
  const detail = useQuery(diningDetailQueryOptions(afterpartyId));

  if (detail.isPending) {
    return <p className={styles.loading}>뒤풀이 정보를 불러오는 중입니다.</p>;
  }

  if (detail.error || detail.data === undefined) {
    return (
      <DetailError
        message={getAfterpartyApiErrorMessage(detail.error, 'detail')}
        onRetry={() => void detail.refetch()}
        loading={detail.isFetching}
      />
    );
  }

  // 서버는 시작 시각 이후 수정을 409로 거절하므로 같은 정책을 화면 진입에서 먼저 안내합니다.
  if (detail.data.state === 'ENDED') {
    return <DetailError message="이미 시작한 뒤풀이는 수정할 수 없어요." />;
  }

  // 조회 결과가 바뀌면 폼 초기값을 새로 채우도록 식별자를 key로 사용합니다.
  return <DiningForm key={afterpartyId} afterparty={detail.data} />;
}
