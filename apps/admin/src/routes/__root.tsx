/// <reference types="vite/client" />

import { HeadContent, Scripts, createRootRoute } from '@tanstack/react-router';
import '@seed-design/css/base.css';
import '@yapp-plus/ui/fonts.css';
import { seedThemeScript } from '@yapp-plus/ui/seed-theme';
import '@yapp-plus/ui/styles';
import type { ReactNode } from 'react';
import { Providers } from '~/providers';
import { NotFoundPage } from '~/pages/not-found';

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'color-scheme', content: 'light dark' },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1',
      },
      { title: 'YAPP+ Admin' },
    ],
  }),
  shellComponent: RootDocument,
  notFoundComponent: NotFoundPage,
});

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html
      lang="ko"
      style={{ colorScheme: 'light dark' }}
      data-seed=""
      data-seed-color-mode="system"
      data-seed-user-color-scheme="light"
      suppressHydrationWarning
    >
      <head>
        <script id="seed-theme" dangerouslySetInnerHTML={{ __html: seedThemeScript }} />
        <HeadContent />
      </head>
      <body>
        <Providers>{children}</Providers>
        <Scripts />
      </body>
    </html>
  );
}
