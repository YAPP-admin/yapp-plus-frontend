/** 웹 전용 UI 사례를 다른 앱 내부 import 없이 실행합니다. */
import type { StorybookConfig } from '@storybook/react-vite';

const storybookConfig: StorybookConfig = {
  stories: [
    '../stackflow/src/development/moim-preview-panel.stories.tsx',
    '../stackflow/src/development/moim-list-preview.stories.tsx',
    '../stackflow/src/development/flash-detail-preview.stories.tsx',
    '../stackflow/src/development/moim-post-reactions-preview.stories.tsx',
    '../stackflow/src/development/study-cert-preview.stories.tsx',
    '../src/features/moim-post/ui/moim-post.stories.tsx',
    '../src/shared/ui/**/*.stories.tsx',
    '../src/features/flash-form/ui/*.stories.tsx',
    '../src/features/moim-post-editor/*.stories.tsx',
    '../src/pages/home/ui/team-photo-thumbnail.stories.tsx',
    '../src/pages/home/ui/weekly-attendance.stories.tsx',
    '../src/pages/home/ui/attendance-report-summary.stories.tsx',
    '../src/pages/dining/ui/dining-attendance-sheet.stories.tsx',
    '../src/pages/settlement/ui/settlement-proofs.stories.tsx',
    '../src/pages/notice-detail/ui/notice-gallery.stories.tsx',
    '../src/pages/study-detail/ui/study-detail-page.stories.tsx',
  ],
  framework: { name: '@storybook/react-vite', options: {} },
  core: { disableTelemetry: true },
};
export default storybookConfig;
