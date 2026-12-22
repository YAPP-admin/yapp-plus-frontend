/// <reference types="node" />

import type { ExpoConfig } from 'expo/config';
import { existsSync } from 'node:fs';

const variant = process.env.APP_VARIANT ?? 'production';
if (variant !== 'production' && variant !== 'dev') {
  throw new Error('APP_VARIANT는 production 또는 dev여야 합니다.');
}
const isDev = variant === 'dev';
const bundleIdentifier = isDev ? 'org.yapp.yappplus.dev' : 'org.yapp.yappplus';
const apiBaseUrl = isDev
  ? (process.env.API_BASE_URL ?? '')
  : 'https://44nk4mnqi7.execute-api.ap-northeast-2.amazonaws.com';
const googleIosClientId: string = isDev
  ? (process.env.GOOGLE_IOS_CLIENT_ID ?? '')
  : '47093355379-s1gkq650qpgjhvsb2bev9h4na5mlmnsi.apps.googleusercontent.com';
const googleWebClientId: string = isDev
  ? (process.env.GOOGLE_WEB_CLIENT_ID ?? '')
  : '47093355379-bl1tgba0nj3sn5610bn01aeqc7mm4ljb.apps.googleusercontent.com';
const mobileWebUrl = process.env.MOBILE_WEB_URL;
const configuredWebUrl = typeof mobileWebUrl === 'string' ? mobileWebUrl.trim() : '';
const firebaseIosConfig = process.env.FIREBASE_IOS_GOOGLE_SERVICES_FILE;
const firebaseIosConfigFile =
  typeof firebaseIosConfig === 'string' ? firebaseIosConfig.trim() : undefined;
const isTestFlightBuild = ['testflight', 'testflight-dev'].includes(
  process.env.EAS_BUILD_PROFILE ?? '',
);
const apnsEnvironment =
  process.env.APNS_ENVIRONMENT ?? (isTestFlightBuild ? 'production' : 'development');

const isHttpsUrl = (value: string): boolean => {
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
};

if (!isHttpsUrl(apiBaseUrl) || (isDev && !isHttpsUrl(configuredWebUrl))) {
  throw new Error('API_BASE_URL과 Dev MOBILE_WEB_URL은 HTTPS URL이어야 합니다.');
}
if (
  ![googleIosClientId, googleWebClientId].every((value) =>
    /^[\w-]+\.apps\.googleusercontent\.com$/u.test(value),
  )
) {
  throw new Error('Google iOS·Web OAuth client ID 설정을 확인하세요.');
}

if (configuredWebUrl.length > 0 && !isHttpsUrl(configuredWebUrl)) {
  throw new Error('MOBILE_WEB_URL은 HTTPS URL이어야 합니다.');
}

if (isTestFlightBuild && !firebaseIosConfigFile) {
  throw new Error('TestFlight 빌드에는 FIREBASE_IOS_GOOGLE_SERVICES_FILE이 필요합니다.');
}

if (firebaseIosConfigFile && !existsSync(firebaseIosConfigFile)) {
  throw new Error('FIREBASE_IOS_GOOGLE_SERVICES_FILE 경로에 파일이 없습니다.');
}

if (apnsEnvironment !== 'development' && apnsEnvironment !== 'production') {
  throw new Error('APNS_ENVIRONMENT는 development 또는 production이어야 합니다.');
}

const config: ExpoConfig = {
  name: isDev ? 'YAPP+ Dev' : 'YAPP+',
  slug: 'yapp-plus',
  owner: 'yapp-plus-official',
  // Expo Router의 앱 URL과 iOS Bundle ID를 같은 안정 식별자로 유지합니다.
  scheme: bundleIdentifier,
  // 새 운영 바이너리의 출시 버전입니다.
  version: '1.0.12',
  runtimeVersion: {
    policy: 'fingerprint',
  },
  updates: {
    url: 'https://u.expo.dev/e34d595c-d553-4007-ac7c-8e85d6549e44',
  },
  icon: './assets/icon.png',
  orientation: 'portrait',
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier,
    supportsTablet: false,
    usesAppleSignIn: true,
    googleServicesFile: firebaseIosConfigFile,
    entitlements: {
      'aps-environment': apnsEnvironment,
    },
    config: {
      usesNonExemptEncryption: false,
    },
  },
  plugins: [
    'expo-router',
    [
      '@sentry/react-native/expo',
      {
        organization: 'yapp-0k',
        project: 'yapp-plus-mobile',
        // 인증 토큰은 빌드 환경에서만 읽으며 공개 설정·fingerprint에 넣지 않습니다.
      },
    ],
    'expo-secure-store',
    [
      'expo-splash-screen',
      {
        ios: {
          image: './assets/splash.png',
          backgroundColor: '#FF6600',
          resizeMode: 'cover',
          // 그라데이션을 화면 전체에 표시합니다. Expo SDK 갱신 시 옵션 지원 여부를 확인합니다.
          enableFullScreenImage_legacy: true,
        },
      },
    ],
    '@react-native-firebase/app',
    '@react-native-firebase/messaging',
    [
      'expo-build-properties',
      {
        ios: {
          useFrameworks: 'dynamic',
        },
      },
    ],
    [
      'expo-image-picker',
      {
        photosPermission: '팀 세션 인증 사진을 선택하기 위해 사진을 사용합니다.',
        cameraPermission: '팀 세션 인증 사진을 촬영하기 위해 카메라를 사용합니다.',
        microphonePermission: false,
      },
    ],
    [
      'expo-location',
      {
        locationWhenInUsePermission: '출석 확인을 위해 현재 위치를 사용합니다.',
        locationAlwaysPermission: false,
        locationAlwaysAndWhenInUsePermission: false,
        motionUsagePermission: false,
        locationFullAccuracyPermission: false,
      },
    ],
    [
      'react-native-nitro-google-signin',
      {
        iosUrlScheme: `com.googleusercontent.apps.${googleIosClientId.split('.')[0]}`,
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
  },
  extra: {
    // 운영 manifest는 유지하고 Dev 앱에만 별도 공개 설정을 넣습니다.
    ...(isDev ? { appVariant: variant, apiBaseUrl, googleIosClientId, googleWebClientId } : {}),
    mobileWebUrl: configuredWebUrl.length > 0 ? configuredWebUrl : null,
    eas: {
      projectId: 'e34d595c-d553-4007-ac7c-8e85d6549e44',
    },
  },
};

export default config;
