/** 공지 상세 초기 조회 실패를 해당 화면 안에서 재시도 가능하게 처리한다. */
import { ErrorState } from '@/shared/ui/error-state';
import { VStack } from '@seed-design/react';
import { NoticeDetailHeader } from './notice-detail-header';

/** Activity의 Query 오류 재설정 동작을 다시 시도 버튼에 연결합니다. */
export function NoticeDetailError({ onRetry }: { onRetry: () => void }) {
  return (
    <VStack minHeight="100%">
      <NoticeDetailHeader categoryLabel="공지사항" />
      <VStack as="main" flexGrow={1}>
        <ErrorState variant="page" onRetry={onRetry} />
      </VStack>
    </VStack>
  );
}
