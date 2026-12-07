import { bindMobileMonitoringUser, wrapMobileRoot } from '../src/monitoring';
import { configureApiBaseUrl } from '@yapp-plus/api/setup';
import Constants from 'expo-constants';

import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { initialWindowMetrics, SafeAreaProvider } from 'react-native-safe-area-context';
import pretendardVariable from '../assets/fonts/PretendardVariable.ttf';
import { nativeSession } from '../src/auth/native-auth-runtime';
import { startNativeNotificationRuntime } from '../src/notifications/native-notification-runtime';
import { startNativeNotificationRegistrationSync } from '../src/notifications/native-registration-sync';

// 이전 운영 바이너리의 OTA에는 extra가 없으므로 기존 API 기본값을 유지합니다.
const apiBaseUrl: unknown = Constants.expoConfig?.extra?.apiBaseUrl;
if (typeof apiBaseUrl === 'string' && new URL(apiBaseUrl).protocol === 'https:') {
  configureApiBaseUrl(apiBaseUrl);
}

function RootLayout() {
  const [loaded, error] = useFonts({ 'Pretendard Variable': pretendardVariable });

  useEffect(() => bindMobileMonitoringUser(nativeSession), []);
  useEffect(startNativeNotificationRegistrationSync, []);
  useEffect(startNativeNotificationRuntime, []);

  useEffect(() => {
    if (error) {
      console.warn('Pretendard 로딩에 실패해 시스템 글꼴을 사용합니다.');
    }
    if (loaded || error) {
      SplashScreen.hide();
    }
  }, [loaded, error]);

  if (!loaded && !error) {
    return null;
  }

  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <Stack screenOptions={{ headerShown: false }} />
    </SafeAreaProvider>
  );
}

// 모듈을 읽을 때 초기 렌더 전에 호출해야 splash가 먼저 사라지지 않습니다.
void SplashScreen.preventAutoHideAsync().catch(() => {
  console.warn('폰트 로딩 중 splash 유지에 실패했습니다.');
});

export default wrapMobileRoot(RootLayout);
