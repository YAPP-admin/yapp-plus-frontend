/** 웹 전용 사례에도 제품과 같은 SEED 기본 스타일과 폰트를 적용합니다. */
import '@seed-design/css/base.css';
import '@yapp-plus/ui/fonts.css';
import '@yapp-plus/ui/styles';
import type { Preview } from '@storybook/react-vite';

const preview: Preview = { parameters: { layout: 'fullscreen' } };
export default preview;
