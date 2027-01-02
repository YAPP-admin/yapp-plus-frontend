import { client } from '@yapp-plus/api/generated';
import { reportAdminError } from './monitoring/report-error';
import { configureApiBaseUrl } from '@yapp-plus/api/setup';

import { QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { configureAdminApiClient } from './features/login';
import { env } from './env';
import { MockApiBoundary } from './mocks/mock-api-boundary';
import { createAdminQueryClient } from './query-client';

configureApiBaseUrl(env.VITE_API_BASE_URL);

configureAdminApiClient();
client.interceptors.error.use((error) => {
  reportAdminError(error);

  return error;
});

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(createAdminQueryClient);

  return (
    <QueryClientProvider client={queryClient}>
      <MockApiBoundary>{children}</MockApiBoundary>
    </QueryClientProvider>
  );
}
