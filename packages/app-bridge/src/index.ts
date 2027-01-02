/** WebView와 native가 공유하는 브리지 타입·검증·상수 계약을 공개합니다. */
import type { BridgeStore } from '@webview-bridge/web';
import { z } from 'zod';
import type { LocationPermissionResult, LocationResult, OpenAppSettingsResult } from './location';
import type {
  NotificationSettingsResult,
  NotificationOpen,
  MarkNotificationAnalyticsInput,
  AcknowledgeNotificationOpenInput,
  NotificationPermissionResult,
  SetNotificationEnabledInput,
} from './notifications';

import type {
  PickAttendancePhotoInput,
  PickAttendancePhotoResult,
  PickPhotosInput,
  PickPhotosResult,
} from './photo';

export * from './notifications';

export {
  PHOTO_MAX_BYTES,
  PHOTO_MAX_DIMENSION,
  PHOTO_JPEG_QUALITY,
  PHOTO_MAX_FILES,
  nativePhotoSchema,
  pickPhotosInputSchema,
  pickPhotosResultSchema,
  photoPreparationFailureCodeSchema,
  type PickPhotosInput,
  type PickPhotosResult,
  type NativePhoto,
  type PhotoPreparationFailureCode,
  ATTENDANCE_PHOTO_MAX_BYTES,
  ATTENDANCE_PHOTO_MAX_DIMENSION,
  ATTENDANCE_PHOTO_JPEG_QUALITY,
  attendancePhotoSchema,
  pickAttendancePhotoInputSchema,
  pickAttendancePhotoResultSchema,
  type PickAttendancePhotoInput,
  type AttendancePhoto,
  type AttendancePhotoFailure,
  type PickAttendancePhotoResult,
} from './photo';

export {
  locationPermissionSchema,
  locationSampleSchema,
  locationPermissionResultSchema,
  locationResultSchema,
  openAppSettingsResultSchema,
  type LocationPrecision,
  type LocationPermission,
  type LocationSample,
  type LocationErrorCode,
  type LocationFailure,
  type LocationPermissionResult,
  type LocationResult,
  type OpenAppSettingsResult,
} from './location';

export const YAPP_PLUS_WEBVIEW_USER_AGENT_TOKEN = 'YAPPPlusWebView';

export const isYappPlusWebViewUserAgent = (userAgent: string | null | undefined): boolean =>
  typeof userAgent === 'string' &&
  userAgent.split(/\s+/).includes(YAPP_PLUS_WEBVIEW_USER_AGENT_TOKEN);

export type SafeAreaInsets = Readonly<{
  top: number;
  right: number;
  bottom: number;
  left: number;
}>;

/** WebView가 native OIDC를 요청할 때 허용하는 공급자입니다. */
export type AuthProvider = 'apple' | 'google';

/** WebView가 분기할 수 있는 native 인증 결과 상태입니다. */
export const AUTH_STATUS = {
  signedIn: 'SIGNED_IN',
  reviewRequired: 'REVIEW_REQUIRED',
  signupRequired: 'SIGNUP_REQUIRED',
  signedOut: 'SIGNED_OUT',
  authenticating: 'AUTHENTICATING',
  cancelled: 'CANCELLED',
  error: 'ERROR',
  unavailable: 'UNAVAILABLE',
  withdrawn: 'WITHDRAWN',
} as const;

/** 원본 서버 오류를 노출하지 않고 WebView에 전달하는 인증 오류 코드입니다. */
export const AUTH_ERROR_CODE = {
  invalidInput: 'INVALID_INPUT',
  authRequired: 'AUTH_REQUIRED',
  signupExpired: 'SIGNUP_EXPIRED',
  conflict: 'CONFLICT',
  busy: 'BUSY',
  network: 'NETWORK',
  timeout: 'TIMEOUT',
  storage: 'STORAGE',
  server: 'SERVER',
  invalidResponse: 'INVALID_RESPONSE',
  outcomeUnknown: 'OUTCOME_UNKNOWN',
  unsupported: 'UNSUPPORTED',
} as const;

export type AuthErrorCode = (typeof AUTH_ERROR_CODE)[keyof typeof AUTH_ERROR_CODE];

/** 오류 코드별 기본 한국어 안내입니다. WebView는 필요하면 이 값을 그대로 표시할 수 있습니다. */
export const AUTH_ERROR_MESSAGE: Readonly<Record<AuthErrorCode, string>> = {
  [AUTH_ERROR_CODE.invalidInput]: '입력한 정보를 다시 확인해 주세요.',
  [AUTH_ERROR_CODE.authRequired]: '로그인이 필요해요.',
  [AUTH_ERROR_CODE.signupExpired]: '가입 정보가 만료되었어요. 다시 로그인해 주세요.',
  [AUTH_ERROR_CODE.conflict]: '이미 처리된 요청이에요.',
  [AUTH_ERROR_CODE.busy]: '로그인을 진행하고 있어요. 잠시만 기다려 주세요.',
  [AUTH_ERROR_CODE.network]: '네트워크 연결을 확인해 주세요.',
  [AUTH_ERROR_CODE.timeout]: '요청 시간이 초과되었어요. 다시 시도해 주세요.',
  [AUTH_ERROR_CODE.storage]: '로그인 정보를 저장하지 못했어요. 다시 시도해 주세요.',
  [AUTH_ERROR_CODE.server]: '로그인 처리 중 문제가 발생했어요. 다시 시도해 주세요.',
  [AUTH_ERROR_CODE.invalidResponse]: '로그인 응답을 처리하지 못했어요. 다시 시도해 주세요.',
  [AUTH_ERROR_CODE.outcomeUnknown]: '요청 결과를 확인하지 못했어요. 다시 로그인해 주세요.',
  [AUTH_ERROR_CODE.unsupported]: '현재 지원하지 않는 기능이에요.',
};

export type AuthFieldError = Readonly<{
  field: 'name' | 'phoneNumber';
  code: 'REQUIRED' | 'INVALID_FORMAT' | 'TOO_LONG' | 'ALREADY_EXISTS';
}>;

/** 이름 오류는 인증 실패로 처리하지 않고 미지원 값으로 정규화합니다. */
export const sessionNameSchema = z.string().trim().min(1).optional().catch(undefined);

export type AuthSession = Readonly<{
  accessToken: string;
  expiresAt: number;
  userId: number;
  name?: string;
  sessionId: string;
  tokenVersion: number;
}>;

/** 직접 인증 성공에서만 전달하며, 대기 계정이 같은 실행 중 승인됐을 때 가입 완료 화면을 한 번 표시합니다. */
export type ReviewTransition = 'NONE' | 'PENDING_TO_APPROVED';

/** 세션을 저장하지 않는 가입 심사 제한 결과입니다. */
export type ReviewRequired = Readonly<{
  status: typeof AUTH_STATUS.reviewRequired;
  userId: number;
  reviewStatus: 'PENDING' | 'REJECTED' | null;
}>;

/**
 * WebView로 전달해도 되는 인증 결과입니다.
 * refresh token과 registration token, 서버의 원문 오류는 native 경계를 넘지 않습니다.
 */
export type AuthResult =
  | Readonly<{
      status: typeof AUTH_STATUS.signedIn;
      session: AuthSession;
      reviewTransition: ReviewTransition;
    }>
  | ReviewRequired
  | Readonly<{ status: typeof AUTH_STATUS.signupRequired; expiresAt: number }>
  | Readonly<{ status: typeof AUTH_STATUS.signedOut }>
  | Readonly<{ status: typeof AUTH_STATUS.authenticating }>
  | Readonly<{ status: typeof AUTH_STATUS.cancelled }>
  | Readonly<{
      status: typeof AUTH_STATUS.error | typeof AUTH_STATUS.unavailable;
      code: AuthErrorCode;
      retryable: boolean;
      fieldErrors?: readonly AuthFieldError[];
    }>
  | Readonly<{ status: typeof AUTH_STATUS.withdrawn }>;

const signedInResultSchema = z.object({
  status: z.literal('SIGNED_IN'),
  session: z.object({
    accessToken: z.string().min(1),
    expiresAt: z.number().finite(),
    userId: z.number().int(),
    name: sessionNameSchema,
    sessionId: z.string().min(1),
    tokenVersion: z.number().int().positive(),
  }),
  reviewTransition: z.enum(['NONE', 'PENDING_TO_APPROVED']),
});

const otherAuthResultSchemas = [
  z.object({
    status: z.literal('REVIEW_REQUIRED'),
    userId: z.number().int(),
    reviewStatus: z.enum(['PENDING', 'REJECTED']).nullable(),
  }),
  z.object({ status: z.literal('SIGNUP_REQUIRED'), expiresAt: z.number().finite() }),
  z.object({ status: z.enum(['SIGNED_OUT', 'AUTHENTICATING', 'CANCELLED', 'WITHDRAWN']) }),
  z.object({
    status: z.enum(['ERROR', 'UNAVAILABLE']),
    code: z.enum(AUTH_ERROR_CODE),
    retryable: z.boolean(),
    fieldErrors: z
      .array(
        z.object({
          field: z.enum(['name', 'phoneNumber']),
          code: z.enum(['REQUIRED', 'INVALID_FORMAT', 'TOO_LONG', 'ALREADY_EXISTS']),
        }),
      )
      .optional(),
  }),
] as const;

/** 새 native와 웹 내부 계약은 SIGNED_IN의 reviewTransition을 반드시 포함합니다. */
export const authResultSchema = z.discriminatedUnion('status', [
  signedInResultSchema,
  ...otherAuthResultSchemas,
]) satisfies z.ZodType<AuthResult>;

/** 웹 수신 경계에서 인증 계약을 검증하고 잘못된 응답은 자격 없는 오류로 변환합니다. */
export function normalizeAuthResult(input: unknown): AuthResult | undefined {
  if (input === undefined) {
    return undefined;
  }
  const result = authResultSchema.safeParse(input);
  return result.success
    ? result.data
    : { status: 'ERROR', code: 'INVALID_RESPONSE', retryable: false };
}

export const signInInputSchema = z.object({
  provider: z.enum(['apple', 'google']),
});
export const completeSignupInputSchema = z.object({
  name: z.string(),
  phoneNumber: z.string(),
});
export const refreshSessionInputSchema = z.object({
  sessionId: z.string().min(1),
  tokenVersion: z.number().int().positive(),
});

export type SignInInput = z.infer<typeof signInInputSchema>;
export type CompleteSignupInput = z.infer<typeof completeSignupInputSchema>;
export type RefreshSessionInput = z.infer<typeof refreshSessionInputSchema>;

/** 구형 앱의 필드 생략과 알 수 없는 플랫폼 상태는 웹 visibility로 대체합니다. */
export const appLifecycleStateSchema = z.enum(['active', 'inactive', 'background', 'unknown']);

/** 현재 문서가 준비된 화면을 알릴 때 사용할 입력입니다. */
export const screenReadyInputSchema = z.strictObject({
  screen: z.enum(['home', 'login']),
  documentId: z.string().refine((id) => id.trim().length > 0),
});

/** 최초 화면 준비 신호입니다. 문서 식별자는 네이티브가 발급합니다. */
export type ScreenReadyInput = Readonly<z.infer<typeof screenReadyInputSchema>>;

/** 최초 준비를 막은 구간과 결과만 받고 오류 원문은 거절합니다. */
export const startupIssueInputSchema = z.strictObject({
  documentId: screenReadyInputSchema.shape.documentId,
  stage: z.enum(['auth', 'home', 'login']),
  outcome: z.enum(['failure', 'cancelled', 'excluded']),
});

/** 현재 문서의 준비 실패·취소·제외를 분류하는 신호입니다. */
export type StartupIssueInput = Readonly<z.infer<typeof startupIssueInputSchema>>;

/** safe-area 공유 상태와 native 인증 RPC의 공개 계약입니다. */
export type AppBridgeState = {
  /** 네이티브 전면 상태입니다. 구형 앱은 제공하지 않을 수 있습니다. */
  appLifecycleState?: z.infer<typeof appLifecycleStateSchema>;
  /** Native가 공개한 현재 문서 세대입니다. 로드 중에는 null이고 구버전 앱은 생략합니다. */
  startupDocumentId?: string | null;
  /** 문서 세대와 화면 준비 상태를 전달합니다. 응답은 계측 수집을 보장하지 않습니다. */
  reportScreenReady: (input: ScreenReadyInput) => Promise<void>;
  /** 현재 문서의 준비 실패·취소·제외를 전달합니다. */
  reportStartupIssue: (input: StartupIssueInput) => Promise<void>;
  /** 최신 탭 한 건이며 웹 처리 확인 또는 세션 종료 후 null로 돌아갑니다. */
  notificationOpen: NotificationOpen | null;
  /** 수신 갱신 신호입니다. 읽지 않은 개수와 무관합니다. */
  notificationRevision: number;
  /** 현재 eventId와 일치할 때만 이동 대기를 지웁니다. 잘못된 입력은 무시합니다. */
  acknowledgeNotificationOpen: (input: AcknowledgeNotificationOpenInput) => Promise<void>;
  /** 지원 여부를 확인한 웹이 현재 탭의 분석 진행 단계를 알립니다. */
  markNotificationAnalytics: (input: MarkNotificationAnalyticsInput) => Promise<void>;
  safeAreaInsets: SafeAreaInsets;
  getSafeAreaInsets: () => Promise<SafeAreaInsets>;
  signIn: (input: SignInInput) => Promise<AuthResult>;
  completeSignup: (input: CompleteSignupInput) => Promise<AuthResult>;
  getSession: () => Promise<AuthResult>;
  refreshSession: (input: RefreshSessionInput) => Promise<AuthResult>;
  signOut: () => Promise<AuthResult>;
  withdraw: () => Promise<AuthResult>;
  /** 팝업 없이 위치 권한과 서비스 상태를 조회한다. */
  getLocationPermission: () => Promise<LocationPermissionResult>;
  /** 사용 중 권한을 확인하고 현재 위치를 한 번 측정한다. */
  requestCurrentLocation: () => Promise<LocationResult>;
  /** 사용자가 선택했을 때 앱 설정을 연다. 권한 변경을 의미하지 않는다. */
  openAppSettings: () => Promise<OpenAppSettingsResult>;
  /** 팝업 없이 저장된 수신 선택과 OS 권한을 조회합니다. */
  getNotificationSettings: () => Promise<NotificationSettingsResult>;
  /** 권한·서버 반영·저장에 성공한 경우에만 수신 선택을 확정합니다. */
  setNotificationEnabled: (
    input: SetNotificationEnabledInput,
  ) => Promise<NotificationSettingsResult>;
  /** OS 권한만 요청하며 저장된 수신 선택은 변경하지 않습니다. */
  requestNotificationPermission: () => Promise<NotificationPermissionResult>;
  /** 사용자 선택으로 사진을 준비한다. 업로드·출석 제출은 수행하지 않는다. */
  pickAttendancePhoto: (input: PickAttendancePhotoInput) => Promise<PickAttendancePhotoResult>;
  /** 앨범에서 여러 사진을 준비합니다. 업로드는 수행하지 않습니다. */
  pickPhotos: (input: PickPhotosInput) => Promise<PickPhotosResult>;
  /** 사용자 요청으로 텍스트를 복사합니다. 원문은 반환하거나 상태에 보관하지 않습니다. */
  copyClipboard: (text: string) => Promise<void>;
};

export type AppBridgeStore = BridgeStore<AppBridgeState>;

export const INITIAL_SAFE_AREA_INSETS: SafeAreaInsets = Object.freeze({
  top: 0,
  right: 0,
  bottom: 0,
  left: 0,
});

export const SAFE_AREA_CSS_VARIABLES = Object.freeze({
  top: '--safe-area-inset-top',
  right: '--safe-area-inset-right',
  bottom: '--safe-area-inset-bottom',
  left: '--safe-area-inset-left',
} as const);

export const SEED_SAFE_AREA_CSS_VARIABLES = Object.freeze({
  top: '--seed-safe-area-top',
  right: '--seed-safe-area-right',
  bottom: '--seed-safe-area-bottom',
  left: '--seed-safe-area-left',
} as const);

const normalizeInset = (value: number | undefined): number => {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return 0;
  }

  return Math.max(0, value);
};

export const normalizeSafeAreaInsets = (
  insets?: Partial<SafeAreaInsets> | null,
): SafeAreaInsets => ({
  top: normalizeInset(insets?.top),
  right: normalizeInset(insets?.right),
  bottom: normalizeInset(insets?.bottom),
  left: normalizeInset(insets?.left),
});
