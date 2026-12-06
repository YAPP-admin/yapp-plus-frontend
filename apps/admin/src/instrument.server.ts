/** 공식 SDK 플러그인의 Nitro 시작 훅에서 Node 수집을 첫 요청 전에 초기화합니다. */
import { initializeNodeMonitoring } from './monitoring/server-node';

initializeNodeMonitoring();
