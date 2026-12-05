/** API·React 진입점보다 먼저 실행하는 웹 전용 수집 초기화입니다. */
import { initializeWebMonitoring } from './index';

initializeWebMonitoring(import.meta.env);
