import { createRouter } from '@tanstack/react-router';
import { connectAdminRouter } from './monitoring/report-error';
import { routeTree } from './routeTree.gen';

export function getRouter() {
  const router = createRouter({
    routeTree,
    defaultPreload: 'intent',
    scrollRestoration: true,
  });
  connectAdminRouter(router);

  return router;
}
