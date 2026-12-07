/** 공식 client 진입점의 hydration을 유지하면서 React 19 오류 콜백을 SDK에 연결합니다. */
import './instrument.client';
import { getBrowserErrorHandlers } from './monitoring/browser';
import { StartClient } from '@tanstack/react-start/client';
import { StrictMode, startTransition } from 'react';
import { hydrateRoot } from 'react-dom/client';

startTransition(() => {
  hydrateRoot(
    document,
    <StrictMode>
      <StartClient />
    </StrictMode>,
    getBrowserErrorHandlers(),
  );
});
