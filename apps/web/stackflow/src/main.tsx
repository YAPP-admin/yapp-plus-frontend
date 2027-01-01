/** 브라우저의 전역 설정과 React 루트를 준비해 앱 시작 흐름에 전달합니다. */
import '@/app/monitoring/initialize';

import { configureApiBaseUrl } from '@yapp-plus/api/setup';

import '@seed-design/css/base.css';
import '@seed-design/css/recipes/app-bar.css';
import '@seed-design/css/recipes/app-bar-main.css';
import '@seed-design/css/recipes/app-screen.css';
import '@yapp-plus/ui/styles';
import './styles.css';
import { createRoot } from 'react-dom/client';
import { initializeAnalytics } from '@/app/analytics';
import { detectPlatform, getReducedMotionPreference } from './platform';
import { env } from './env';
import { startApp } from './start-app';

const root = document.getElementById('root');

if (!root) {
  throw new Error('YAPP+ 웹 앱의 root 요소를 찾을 수 없습니다.');
}

initializeAnalytics();

const initialContext = {
  platform: detectPlatform(),
  reducedMotion: getReducedMotionPreference(),
};

configureApiBaseUrl(env.VITE_API_BASE_URL);
void startApp(createRoot(root), initialContext);
