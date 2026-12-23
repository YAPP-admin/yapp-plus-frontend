/** 기존 뒤풀이 API로 실제 정산 목록을 연결하고 Suspense·오류 경계에서 조회 상태를 처리합니다. */
import { ScreenPullToRefresh } from '@/shared/ui/screen-pull-to-refresh';
import { Suspense } from 'react';
import type { FallbackProps } from 'react-error-boundary';
import { VStack } from '@seed-design/react';
import { ActionButton } from '@yapp-plus/ui';
import { useNativeAuthSession } from '@/features/auth';
import { LocalErrorBoundary } from '@/shared/ui/local-error-boundary';
import { ErrorState } from '@/shared/ui/error-state';
import { useSettlementList } from '../model/use-settlement-list';
import type { SettlementListSelection } from '../model/settlement-list';
import { SettlementListPage } from './settlement-list-page';

/** 로그인과 오류 경계를 유지하며 예시 사용자·금액을 실제 목록에 공급하지 않습니다. */
export function SettlementListLivePage(props: {
  selection: SettlementListSelection;
  onSelectionChange: (value: SettlementListSelection) => void;
}) {
  const { phase } = useNativeAuthSession();
  const allowed =
    phase === 'SIGNED_IN' ||
    (phase === 'BROWSER' && import.meta.env.DEV && import.meta.env.VITE_API_MOCKING === 'true');

  if (!allowed) {
    return (
      <SettlementListPage
        {...props}
        entries={[]}
        userId={0}
        emptyMessage="YAPP+ 앱에 로그인한 후 정산을 확인할 수 있어요."
      />
    );
  }
  const renderError = ({ resetErrorBoundary }: FallbackProps) => (
    <SettlementListPage
      {...props}
      entries={[]}
      userId={0}
      errorFallback={
        <ErrorState
          variant="page"
          title="정산 목록을 불러오지 못했어요."
          onRetry={resetErrorBoundary}
        />
      }
    />
  );

  return (
    <LocalErrorBoundary fallbackRender={renderError}>
      <Suspense
        fallback={
          <SettlementListPage
            {...props}
            entries={[]}
            userId={0}
            emptyMessage="정산을 불러오고 있어요."
          />
        }
      >
        <Content {...props} />
      </Suspense>
    </LocalErrorBoundary>
  );
}
function Content(props: {
  selection: SettlementListSelection;
  onSelectionChange: (value: SettlementListSelection) => void;
}) {
  const { parties, entries, userId, refresh, summaryFailed, summaryLoading, retrySummaries } =
    useSettlementList(props.selection.tab);
  const emptyMessage = parties.hasNextPage ? '뒤풀이를 더 확인해 주세요.' : undefined;
  const content = (
    <SettlementListPage
      {...props}
      entries={summaryLoading ? [] : entries}
      userId={userId}
      emptyMessage={summaryLoading ? '정산을 불러오고 있어요.' : emptyMessage}
      errorFallback={
        summaryFailed ? (
          <ErrorState
            variant="page"
            title="정산 목록을 불러오지 못했어요."
            onRetry={() => void retrySummaries()}
          />
        ) : undefined
      }
    >
      <VStack gap="x3">
        {parties.hasNextPage && (
          <ActionButton
            onClick={() => void parties.fetchNextPage()}
            loading={parties.isFetchingNextPage}
            disabled={parties.isFetching}
          >
            뒤풀이 더 보기
          </ActionButton>
        )}
      </VStack>
    </SettlementListPage>
  );

  return <ScreenPullToRefresh onRefresh={refresh}>{content}</ScreenPullToRefresh>;
}
