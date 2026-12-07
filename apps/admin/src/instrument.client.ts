/** hydration 및 API 설정보다 먼저 브라우저 수집을 초기화합니다. */
import { initializeBrowserMonitoring } from './monitoring/browser';

initializeBrowserMonitoring(import.meta.env);
