/** 기존 탭·Activity 스크롤을 유지하며 현재 본문의 당기기만 SEED에 전달합니다. */
import type { ReactNode } from 'react';
import '@seed-design/css/recipes/pull-to-refresh.css';
import {
  PullToRefreshContent,
  PullToRefreshIndicator,
  PullToRefreshRoot,
} from '../../../seed-design/ui/pull-to-refresh';
import { useScreenActiveContext } from '../lib/screen-activity';

type ScreenPullToRefreshProps = {
  children: ReactNode;

  /** 탐색 헤더는 본문 스크롤과 당기기 영역 밖에 고정합니다. */
  header?: ReactNode;
  onRefresh: () => Promise<void>;
  disabled?: boolean;
};

/** 새로고침할 데이터와 완료 시점은 화면의 onRefresh가 결정합니다. */
export function ScreenPullToRefresh({
  children,
  header,
  onRefresh,
  disabled = false,
}: ScreenPullToRefreshProps) {
  const active = useScreenActiveContext();

  const body = (
    <PullToRefreshRoot
      disabled={disabled || !active}
      data-screen-pull-to-refresh
      onPtrRefresh={onRefresh}
      style={{
        height: '100%',
        minHeight: 0,
        width: '100%',
        flexGrow: 1,
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <PullToRefreshIndicator aria-hidden="true" style={{ flexShrink: 0 }} />
      <PullToRefreshContent
        style={{ display: 'flex', flexDirection: 'column', flexGrow: 1, minHeight: '100%' }}
      >
        {children}
      </PullToRefreshContent>
    </PullToRefreshRoot>
  );

  if (header == null) {
    return body;
  }

  return (
    <div
      style={{
        display: 'grid',
        height: '100%',
        minHeight: 0,
        gridTemplateColumns: 'minmax(0, 1fr)',
        gridTemplateRows: 'auto minmax(0, 1fr)',
      }}
    >
      {header}
      {body}
    </div>
  );
}
