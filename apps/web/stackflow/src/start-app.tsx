/** 모의 API 준비와 Stackflow 생성을 조율하고 같은 React 루트에 시작 상태를 표시합니다. */
import type { ReactNode } from 'react';
import type { Root } from 'react-dom/client';
import { AppErrorBoundary } from '@/app/app-error-boundary';
import { Providers } from '@/app/providers';
import { prepareMockApi } from '@/mocks/mock-api-startup';
import { App } from './app';
import type { StackflowInitialContext } from './platform';
import { createStackflowApp } from './stack';

/** 브라우저 진입점에서 한 번 호출하며 대기 화면과 앱이 상위 Provider를 공유합니다. */
export async function startApp(appRoot: Root, initialContext: StackflowInitialContext) {
  function renderApp(content: ReactNode) {
    appRoot.render(
      <AppErrorBoundary>
        <Providers>{content}</Providers>
      </AppErrorBoundary>,
    );
  }

  const mock = prepareMockApi();

  if (mock.kind === 'invalid') {
    renderApp(<p role="alert">{mock.message}</p>);

    return;
  }

  if (mock.kind === 'pending') {
    renderApp(<output>콘텐츠를 불러오고 있습니다.</output>);

    try {
      await mock.ready;
    } catch {
      renderApp(<p role="alert">콘텐츠를 불러오지 못했습니다. 새로고침해 주세요.</p>);

      return;
    }
  }

  // history-sync는 생성 시 URL을 읽고 구독하므로 모의 응답이 준비된 뒤 생성합니다.
  try {
    const { Stack } = createStackflowApp({
      reducedMotion: initialContext.reducedMotion,
      queryClient: 'initial-context',
    });
    renderApp(<App Stack={Stack} initialContext={initialContext} />);
  } catch (error) {
    renderApp(<StackflowStartupError error={error} />);
  }
}

// 렌더 밖에서 발생한 오류를 기존 오류 경계가 처리할 수 있게 전달합니다.
function StackflowStartupError({ error }: { error: unknown }): never {
  throw error;
}
