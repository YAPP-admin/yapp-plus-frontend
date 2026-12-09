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

// 운영 앱은 생성 SDK의 기본 주소와 관계없이 운영 API를 사용합니다.
const extra = Constants.expoConfig?.extra;
const apiBaseUrl: unknown =
  extra?.appVariant === 'dev'
    ? extra.apiBaseUrl
    : 'https://44nk4mnqi7.execute-api.ap-northeast-2.amazonaws.com';

if (typeof apiBaseUrl !== 'string' || new URL(apiBaseUrl).protocol !== 'https:') {
  throw new Error('앱의 API 서버 설정을 확인해 주세요.');
}
configureApiBaseUrl(apiBaseUrl);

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
