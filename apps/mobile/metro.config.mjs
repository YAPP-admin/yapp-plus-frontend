/** Expo 기본 번들 설정에 Sentry Debug ID·소스맵 serializer를 연결합니다. */
import { getSentryExpoConfig } from '@sentry/react-native/metro.js';

export default getSentryExpoConfig(import.meta.dirname);
