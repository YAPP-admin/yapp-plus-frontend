import { Fragment, lazy as reactLazy } from 'react';
import { type Register, defineConfig, type ActivityBaseParams } from '@stackflow/config';
import type { StackflowPlugin } from '@stackflow/core';
import { LinkUrlResolverProvider } from '@stackflow/link';
import { historySyncPlugin, type Route } from '@stackflow/plugin-history-sync';
import { basicRendererPlugin } from '@stackflow/plugin-renderer-basic';
import { lazy, stackflow as createStackflow } from '@stackflow/react';
import { seedPlugin } from '@seed-design/stackflow';
import { type ComponentProps, type ReactNode } from 'react';
import type { TabsState } from '@/app/navigation/tab';
import { activityPopPlugin } from '@/shared/lib/activity-pop';
import type { DiningSource } from '@/pages/dining';
import type { SettlementListSelection } from '@/pages/settlement';
import './settlement-params';
import type { QueryClient } from '@tanstack/react-query';
import { accountBoundaryPlugin, nativeEntryGuard } from './account-boundary';
import { notificationNavigationPlugin } from './notification-navigation';
import { startupScreenPlugin } from './startup-screen';
import type { StackflowInitialContext } from './platform';
import { NoticeDetailActivity } from './activities/notice-detail-activity';

type TabsParams = ActivityBaseParams & TabsState & { imageId?: string };
type TeamPhotoParams = ActivityBaseParams & {
  stage?: 'upload' | 'complete';
  error?: 'true';
  sessionId?: string;
};
type TeamGuideParams = ActivityBaseParams & { sessionId?: string };
type BooleanQueryParams = ActivityBaseParams & { error?: 'true' };
type AlertsParams = ActivityBaseParams;
type SignupParams = ActivityBaseParams & { step?: 'phone' };
type AttendanceReportParams = ActivityBaseParams & { step?: 'type' | 'reason' };

declare module '@stackflow/config' {
  // Stackflow의 module augmentation은 interface 병합이 필요합니다.
  // oxlint-disable-next-line typescript/consistent-type-definitions
  interface Register {
    Tabs: TabsParams;
    Alerts: AlertsParams;
    NoticeDetail: {
      noticeId: string;
      imageId?: string;
      imageMenu?: 'open';
    };
    NotFound: EmptyActivityParams;
    Attendance: EmptyActivityParams;
    AttendanceRules: EmptyActivityParams;
    AttendanceCode: EmptyActivityParams;
    AttendanceReport: AttendanceReportParams;
    TeamAttendanceGuide: TeamGuideParams;
    AttendanceComplete: EmptyActivityParams;
    Settings: EmptyActivityParams;
    TeamAttendanceUpload: TeamPhotoParams;
    TeamAttendanceGallery: EmptyActivityParams;
    TeamAttendanceFeed: { sessionId: string; photoId?: string; imageId?: string };
    TeamAttendanceError: EmptyActivityParams;
    Login: BooleanQueryParams;
    LoginError: EmptyActivityParams;
    Error: EmptyActivityParams;
    Signup: SignupParams;
    SignupStatus: EmptyActivityParams;
    SignupComplete: EmptyActivityParams;
    SignupUnregistered: EmptyActivityParams;
    DevRoutes: EmptyActivityParams;
    MoimPreview: EmptyActivityParams;
    FlashCreate: EmptyActivityParams;
    FlashDetail: { impromptuId: string };
    StudyDetail: { gatheringId: string; tab?: 'participants' | 'activity' };
    StudyCertCompose: { gatheringId: string };
    StudyCertDetail: { gatheringId: string; postId: string };
    StudyCertEdit: { gatheringId: string; postId: string };
    StudyDetailPreview: {
      studyId: string;
      tab?: 'participants' | 'activity';
      source?: 'community';
    };
    StudyCertComposePreview: { studyId: string; weekId?: string; source?: 'community' };
    StudyCertDetailPreview: { studyId: string; postId: string; source?: 'community' };
    StudyCertEditPreview: { studyId: string; postId: string; source?: 'community' };

    DiningDetail: { diningId: string; source?: DiningSource };
  }
}

type EmptyActivityParams = ActivityBaseParams;

const StudyProvider =
  import.meta.env.DEV || MOIM_PREVIEW_BUILD_ENABLED
    ? reactLazy(() =>
        import('./development/study-navigation').then((m) => ({ default: m.StudyProvider })),
      )
    : Fragment;
function studyActivity<Name extends Extract<keyof Register, `Study${string}Preview`>>(name: Name) {
  return lazy<Register[Name]>(() =>
    import.meta.env.DEV || MOIM_PREVIEW_BUILD_ENABLED
      ? import('./development/study-navigation').then((module) => ({ default: module[name] }))
      : import('./activities/activities').then((module) => ({ default: module.NotFoundActivity })),
  );
}

export const activityComponents = {
  FlashCreate: lazy<EmptyActivityParams>(() =>
    import.meta.env.DEV || MOIM_PREVIEW_BUILD_ENABLED
      ? import('./development/flash-create-activity').then(({ FlashCreateActivity }) => ({
          default: FlashCreateActivity,
        }))
      : import('./activities/activities').then(({ NotFoundActivity }) => ({
          default: NotFoundActivity,
        })),
  ),
  FlashDetail: lazy<Register['FlashDetail']>(() =>
    import.meta.env.DEV || MOIM_PREVIEW_BUILD_ENABLED
      ? import('./development/flash-detail-activity').then(({ FlashDetailActivity }) => ({
          default: FlashDetailActivity,
        }))
      : import('./activities/activities').then(({ NotFoundActivity }) => ({
          default: NotFoundActivity,
        })),
  ),
  StudyDetail: lazy<Register['StudyDetail']>(() =>
    import.meta.env.DEV || MOIM_PREVIEW_BUILD_ENABLED
      ? import('./development/study-detail-activity').then(({ StudyDetailActivity }) => ({
          default: StudyDetailActivity,
        }))
      : import('./activities/activities').then(({ NotFoundActivity }) => ({
          default: NotFoundActivity,
        })),
  ),
  StudyCertCompose: lazy<Register['StudyCertCompose']>(() =>
    import.meta.env.DEV || MOIM_PREVIEW_BUILD_ENABLED
      ? import('./development/study-cert-compose-activity').then(
          ({ StudyCertComposeActivity }) => ({
            default: StudyCertComposeActivity,
          }),
        )
      : import('./activities/activities').then(({ NotFoundActivity }) => ({
          default: NotFoundActivity,
        })),
  ),
  StudyCertDetail: lazy<Register['StudyCertDetail']>(() =>
    import.meta.env.DEV || MOIM_PREVIEW_BUILD_ENABLED
      ? import('./development/study-cert-detail-activity').then(({ StudyCertDetailActivity }) => ({
          default: StudyCertDetailActivity,
        }))
      : import('./activities/activities').then(({ NotFoundActivity }) => ({
          default: NotFoundActivity,
        })),
  ),
  StudyCertEdit: lazy<Register['StudyCertEdit']>(() =>
    import.meta.env.DEV || MOIM_PREVIEW_BUILD_ENABLED
      ? import('./development/study-cert-edit-activity').then(({ StudyCertEditActivity }) => ({
          default: StudyCertEditActivity,
        }))
      : import('./activities/activities').then(({ NotFoundActivity }) => ({
          default: NotFoundActivity,
        })),
  ),
  StudyDetailPreview: studyActivity('StudyDetailPreview'),
  StudyCertComposePreview: studyActivity('StudyCertComposePreview'),
  StudyCertDetailPreview: studyActivity('StudyCertDetailPreview'),
  StudyCertEditPreview: studyActivity('StudyCertEditPreview'),
  MoimPreview: lazy<EmptyActivityParams>(() =>
    import.meta.env.DEV || MOIM_PREVIEW_BUILD_ENABLED
      ? import('./development/moim-preview').then(({ MoimPreview }) => ({ default: MoimPreview }))
      : import('./activities/activities').then(({ NotFoundActivity }) => ({
          default: NotFoundActivity,
        })),
  ),
  SettlementEdit: lazy<{ diningId: string; settlementId: string; step?: 'roster' }>(() =>
    import('./activities/activities').then(({ SettlementEditActivity }) => ({
      default: SettlementEditActivity,
    })),
  ),
  SettlementStatus: lazy<{ diningId: string; settlementId: string; imageId?: string }>(() =>
    import('./activities/activities').then(({ SettlementStatusActivity }) => ({
      default: SettlementStatusActivity,
    })),
  ),
  SettlementSend: lazy<{ diningId: string; imageId?: string }>(() =>
    import('./activities/activities').then(({ SettlementSendActivity }) => ({
      default: SettlementSendActivity,
    })),
  ),
  SettlementList: lazy<Partial<SettlementListSelection>>(() =>
    import('./activities/activities').then(({ SettlementListActivity }) => ({
      default: SettlementListActivity,
    })),
  ),
  Tabs: lazy<TabsParams>(() =>
    import('./activities/activities').then(({ TabsActivity }) => ({
      default: TabsActivity,
    })),
  ),
  Alerts: lazy<AlertsParams>(() =>
    import('./activities/activities').then(({ AlertsActivity }) => ({
      default: AlertsActivity,
    })),
  ),
  NoticeDetail: NoticeDetailActivity,
  NotFound: lazy<EmptyActivityParams>(() =>
    import('./activities/activities').then(({ NotFoundActivity }) => ({
      default: NotFoundActivity,
    })),
  ),
  Attendance: lazy<EmptyActivityParams>(() =>
    import('./activities/activities').then(({ AttendanceActivity }) => ({
      default: AttendanceActivity,
    })),
  ),
  AttendanceRules: lazy<EmptyActivityParams>(() =>
    import('./activities/activities').then(({ AttendanceRulesActivity }) => ({
      default: AttendanceRulesActivity,
    })),
  ),
  AttendanceCode: lazy<EmptyActivityParams>(() =>
    import('./activities/home-sheets').then((module) => ({
      default: module.AttendanceCodeActivity,
    })),
  ),
  AttendanceReport: lazy<AttendanceReportParams>(() =>
    import('./activities/home-sheets').then((module) => ({
      default: module.AttendanceReportActivity,
    })),
  ),
  TeamAttendanceGuide: lazy<EmptyActivityParams>(() =>
    import('./activities/home-sheets').then((module) => ({
      default: module.TeamAttendanceGuideActivity,
    })),
  ),
  AttendanceComplete: lazy<EmptyActivityParams>(() =>
    import('./activities/activities').then(({ AttendanceCompleteActivity }) => ({
      default: AttendanceCompleteActivity,
    })),
  ),
  Settings: lazy<EmptyActivityParams>(() =>
    import('./activities/activities').then(({ SettingsActivity }) => ({
      default: SettingsActivity,
    })),
  ),
  TeamAttendanceUpload: lazy<TeamPhotoParams>(() =>
    import('./activities/activities').then(({ TeamAttendanceUploadActivity }) => ({
      default: TeamAttendanceUploadActivity,
    })),
  ),
  TeamAttendanceGallery: lazy<EmptyActivityParams>(() =>
    import('./activities/team-attendance-gallery-activities').then(
      ({ TeamAttendanceGalleryActivity }) => ({
        default: TeamAttendanceGalleryActivity,
      }),
    ),
  ),
  TeamAttendanceFeed: lazy<Register['TeamAttendanceFeed']>(() =>
    import('./activities/team-attendance-gallery-activities').then(
      ({ TeamAttendanceFeedActivity }) => ({
        default: TeamAttendanceFeedActivity,
      }),
    ),
  ),
  TeamAttendanceError: lazy<EmptyActivityParams>(() =>
    import('./activities/activities').then(({ TeamAttendanceErrorActivity }) => ({
      default: TeamAttendanceErrorActivity,
    })),
  ),

  Login: lazy<BooleanQueryParams>(() =>
    import('./activities/activities').then(({ LoginActivity }) => ({
      default: LoginActivity,
    })),
  ),
  LoginError: lazy<EmptyActivityParams>(() =>
    import('./activities/activities').then(({ LoginErrorActivity }) => ({
      default: LoginErrorActivity,
    })),
  ),
  Error: lazy<EmptyActivityParams>(() =>
    import('./activities/activities').then(({ LoginErrorActivity }) => ({
      default: LoginErrorActivity,
    })),
  ),
  Signup: lazy<SignupParams>(() =>
    import('./activities/activities').then(({ SignupActivity }) => ({
      default: SignupActivity,
    })),
  ),
  SignupStatus: lazy<EmptyActivityParams>(() =>
    import('./activities/activities').then(({ SignupStatusActivity }) => ({
      default: SignupStatusActivity,
    })),
  ),
  SignupComplete: lazy<EmptyActivityParams>(() =>
    import('./activities/activities').then(({ SignupCompleteActivity }) => ({
      default: SignupCompleteActivity,
    })),
  ),
  SignupUnregistered: lazy<EmptyActivityParams>(() =>
    import('./activities/activities').then(({ SignupUnregisteredActivity }) => ({
      default: SignupUnregisteredActivity,
    })),
  ),
  DevRoutes: lazy<EmptyActivityParams>(() =>
    import('./activities/activities').then(({ DevRoutesActivity }) => ({
      default: DevRoutesActivity,
    })),
  ),
  HomeDiningPreview: lazy<EmptyActivityParams>(() =>
    import.meta.env.DEV
      ? import('./development/home-dining-preview').then(({ HomeDiningPreview }) => ({
          default: HomeDiningPreview,
        }))
      : import('./activities/activities').then(({ NotFoundActivity }) => ({
          default: NotFoundActivity,
        })),
  ),
  DiningSettlementPreview: lazy<EmptyActivityParams>(() =>
    import.meta.env.DEV
      ? import('./development/dining-settlement-preview').then(({ DiningSettlementPreview }) => ({
          default: DiningSettlementPreview,
        }))
      : import('./activities/activities').then(({ NotFoundActivity }) => ({
          default: NotFoundActivity,
        })),
  ),
  DiningList: lazy<EmptyActivityParams>(() =>
    import('./activities/activities').then(({ DiningListActivity }) => ({
      default: DiningListActivity,
    })),
  ),
  DiningDetail: lazy<Register['DiningDetail']>(() =>
    import('./activities/activities').then(({ DiningDetailActivity }) => ({
      default: DiningDetailActivity,
    })),
  ),
  SettlementCreate: lazy<{ diningId: string; step?: 'amount' }>(() =>
    import('./activities/activities').then(({ SettlementCreateActivity }) => ({
      default: SettlementCreateActivity,
    })),
  ),
  DiningAttendance: lazy<{ diningId: string }>(() =>
    import('./activities/activities').then(({ DiningAttendanceActivity }) => ({
      default: DiningAttendanceActivity,
    })),
  ),
};

const tabRoutes = [
  {
    path: '/',
    decode: ({ session, attendance }: Record<string, string | undefined>) => ({
      initialTab: 'home' as const,
      ...(session === 'team' ? { session } : {}),
      ...(attendance === 'attended' ? { attendance } : {}),
    }),
  },
  { path: '/schedule', decode: () => ({ initialTab: 'schedule' as const }) },
  {
    path: '/notices',
    decode: ({ category }: Record<string, string | undefined>) => ({
      initialTab: 'notices' as const,
      ...(category === 'SESSION' || category === 'ASSIGNMENT' || category === 'OPERATION'
        ? { noticeCategory: category }
        : {}),
    }),
  },
  { path: '/my', decode: () => ({ initialTab: 'my' as const }) },
  {
    path: '/dining',
    decode: ({ tab }: Record<string, string | undefined>) => ({
      initialTab: 'community' as const,
      communityTab: tab === 'moim' ? ('moim' as const) : ('dining' as const),
    }),
  },
];

/** 초기 부모 화면을 한 번에 구성해 가드가 차단한 뒤 추가 진입이 예약되지 않게 합니다. */
function initialHistory(history: NonNullable<Route<never>['defaultHistory']>): typeof history {
  return (...args) => {
    const result = history(...args);

    return {
      entries: Array.isArray(result) ? result : result.entries,
      skipDefaultHistorySetupTransition: true,
    };
  };
}

// 내부 링크의 출처를 URL에 남기거나 외부 쿼리에서 복원하지 않습니다.
function diningRouteParams({ diningId }: ActivityBaseParams) {
  return { diningId: diningId ?? '' };
}

const teamPhotoRoute = {
  path: '/team-attendance/:stage(upload|complete)',
  encode: ({ stage = 'upload', error, sessionId }) => ({
    stage,
    error,
    sessionId,
  }),
  decode: ({ stage, error, sessionId }: Record<string, string | undefined>) => ({
    stage: stage === 'complete' ? 'complete' : 'upload',
    ...(error === 'true' ? { error } : {}),
    ...(sessionId ? { sessionId } : {}),
  }),
  defaultHistory: initialHistory(() => [
    { activityName: 'Tabs', activityParams: { initialTab: 'home' } },
  ]),
} satisfies Route<typeof activityComponents.TeamAttendanceUpload>;

function studyParents(source?: string) {
  if (source === 'community') {
    return [
      {
        activityName: 'Tabs' as const,
        activityParams: { initialTab: 'community' as const, communityTab: 'moim' as const },
      },
    ];
  }

  return [
    ...(import.meta.env.DEV ? [{ activityName: 'DevRoutes' as const, activityParams: {} }] : []),
    { activityName: 'MoimPreview' as const, activityParams: {} },
  ];
}

function certificationParents(gatheringId: string) {
  return [
    ...studyParents('community'),
    {
      activityName: 'StudyDetail' as const,
      activityParams: { gatheringId, tab: 'activity' as const },
    },
  ];
}

function activityParents(studyId = '', source?: string) {
  return [
    ...studyParents(source),
    {
      activityName: 'StudyDetailPreview' as const,
      activityParams: {
        studyId,
        tab: 'activity' as const,
        ...(source === 'community' ? { source: 'community' as const } : {}),
      },
    },
  ];
}
export const stackflowConfig = defineConfig({
  activities: [
    { name: 'Tabs', route: tabRoutes },
    {
      name: 'AttendanceCode',
      route: {
        path: '/attendance/code',
        defaultHistory: initialHistory(() => [
          { activityName: 'Tabs', activityParams: { initialTab: 'home' } },
        ]),
      },
    },
    {
      name: 'AttendanceReport',
      route: {
        path: '/attendance/report',
        defaultHistory: initialHistory(() => [
          { activityName: 'Tabs', activityParams: { initialTab: 'home' } },
        ]),
      },
    },
    {
      name: 'TeamAttendanceGuide',
      route: {
        path: '/team-attendance/guide',
        defaultHistory: initialHistory(() => [
          { activityName: 'Tabs', activityParams: { initialTab: 'home' } },
        ]),
      },
    },
    {
      name: 'Alerts',
      route: {
        path: '/alerts',
        defaultHistory: initialHistory(() => [
          {
            activityName: 'Tabs',
            activityParams: { initialTab: 'home' },
          },
        ]),
      },
    },
    {
      name: 'NoticeDetail',
      route: {
        path: '/notices/:noticeId',
        defaultHistory: initialHistory(() => [
          { activityName: 'Tabs', activityParams: { initialTab: 'notices' } },
        ]),
      },
    },
    {
      name: 'Attendance',
      route: {
        path: '/my/attendance',
        defaultHistory: initialHistory(() => [
          { activityName: 'Tabs', activityParams: { initialTab: 'my' } },
        ]),
      },
    },
    {
      name: 'AttendanceRules',
      route: {
        path: '/my/attendance/rules',
        defaultHistory: initialHistory(() => [
          { activityName: 'Tabs', activityParams: { initialTab: 'my' } },
          { activityName: 'Attendance', activityParams: {} },
        ]),
      },
    },
    {
      name: 'AttendanceComplete',
      route: {
        path: '/attendance/complete',
        defaultHistory: initialHistory(() => [
          { activityName: 'Tabs', activityParams: { initialTab: 'home' } },
        ]),
      },
    },
    {
      name: 'Settings',
      route: {
        path: '/settings',
        defaultHistory: initialHistory(() => [
          { activityName: 'Tabs', activityParams: { initialTab: 'my' } },
        ]),
      },
    },
    {
      name: 'TeamAttendanceGallery',
      route: {
        path: '/team-attendance/proofs',
        defaultHistory: initialHistory(() => [
          { activityName: 'Tabs', activityParams: { initialTab: 'home' } },
        ]),
      },
    },
    {
      name: 'TeamAttendanceFeed',
      route: {
        path: '/team-attendance/proofs/:sessionId',

        // 전체보기는 브라우저 이력 단계만 사용하고 공유 링크에는 선택한 사진까지만 남깁니다.
        encode: ({ sessionId, photoId }: ActivityBaseParams) => ({ sessionId, photoId }),
        decode: ({ sessionId, photoId }) => ({ sessionId: sessionId ?? '', photoId }),
        defaultHistory: initialHistory(() => [
          { activityName: 'Tabs', activityParams: { initialTab: 'home' } },
          { activityName: 'TeamAttendanceGallery', activityParams: {} },
        ]),
      },
    },

    // history-sync의 업로드 동적 세그먼트보다 고정 모아보기 경로를 먼저 검사합니다.
    {
      name: 'TeamAttendanceUpload',
      route: teamPhotoRoute,
    },
    {
      name: 'TeamAttendanceError',
      route: {
        path: '/team-attendance/error',
        defaultHistory: initialHistory(() => [
          { activityName: 'Tabs', activityParams: { initialTab: 'home' } },
        ]),
      },
    },
    { name: 'Login', route: '/login' },
    {
      name: 'LoginError',
      route: {
        path: '/login/error',
        defaultHistory: initialHistory(() => [{ activityName: 'Login', activityParams: {} }]),
      },
    },
    {
      name: 'Error',
      route: {
        path: '/error',
        defaultHistory: initialHistory(() => [{ activityName: 'Login', activityParams: {} }]),
      },
    },
    {
      name: 'Signup',
      route: {
        path: '/signup',
        defaultHistory: initialHistory(() => [{ activityName: 'Login', activityParams: {} }]),
      },
    },
    {
      name: 'SignupStatus',
      route: {
        path: '/signup/status',
        defaultHistory: initialHistory(() => [{ activityName: 'Login', activityParams: {} }]),
      },
    },
    { name: 'SignupComplete', route: '/signup/complete' },
    { name: 'SignupUnregistered', route: '/signup/unregistered' },
    { name: 'DevRoutes', route: '/dev/routes' },

    // 운영에서는 인증 가드 이전에 catch-all NotFound로 해석되도록 경로도 제외합니다.
    ...(import.meta.env.DEV || MOIM_PREVIEW_BUILD_ENABLED
      ? [
          {
            name: 'FlashCreate' as const,
            route: {
              path: '/impromptus/new',
              defaultHistory: initialHistory(() => studyParents('community')),
            },
          },
          {
            name: 'FlashDetail' as const,
            route: {
              path: '/impromptus/:impromptuId',
              defaultHistory: initialHistory(() => studyParents('community')),
            },
          },
          {
            name: 'StudyDetail' as const,
            route: {
              path: '/gatherings/:gatheringId',
              defaultHistory: initialHistory(() => studyParents('community')),
            },
          },
          {
            name: 'StudyCertCompose' as const,
            route: {
              path: '/gatherings/:gatheringId/posts/new',
              defaultHistory: initialHistory(({ gatheringId = '' }) =>
                certificationParents(gatheringId),
              ),
            },
          },
          {
            name: 'StudyCertDetail' as const,
            route: {
              path: '/gatherings/:gatheringId/posts/:postId',
              defaultHistory: initialHistory(({ gatheringId = '' }) =>
                certificationParents(gatheringId),
              ),
            },
          },
          {
            name: 'StudyCertEdit' as const,
            route: {
              path: '/gatherings/:gatheringId/posts/:postId/edit',
              defaultHistory: initialHistory(({ gatheringId = '', postId = '' }) => [
                ...certificationParents(gatheringId),
                { activityName: 'StudyCertDetail', activityParams: { gatheringId, postId } },
              ]),
            },
          },
          {
            name: 'MoimPreview' as const,
            route: {
              path: '/dev/moim',
              defaultHistory: initialHistory(() =>
                import.meta.env.DEV ? [{ activityName: 'DevRoutes', activityParams: {} }] : [],
              ),
            },
          },
          {
            name: 'StudyDetailPreview' as const,
            route: {
              path: '/dev/moim/studies/:studyId',
              defaultHistory: initialHistory(({ source }) => studyParents(source)),
            },
          },
          {
            name: 'StudyCertComposePreview' as const,
            route: {
              path: '/dev/moim/studies/:studyId/certifications/new',
              defaultHistory: initialHistory(({ studyId, source }) =>
                activityParents(studyId, source),
              ),
            },
          },
          {
            name: 'StudyCertDetailPreview' as const,
            route: {
              path: '/dev/moim/studies/:studyId/certifications/:postId',
              defaultHistory: initialHistory(({ studyId, source }) =>
                activityParents(studyId, source),
              ),
            },
          },
          {
            name: 'StudyCertEditPreview' as const,
            route: {
              path: '/dev/moim/studies/:studyId/certifications/:postId/edit',
              defaultHistory: initialHistory(({ studyId = '', postId = '', source }) => [
                ...activityParents(studyId, source),
                {
                  activityName: 'StudyCertDetailPreview',
                  activityParams: {
                    studyId,
                    postId,
                    ...(source === 'community' ? { source } : {}),
                  },
                },
              ]),
            },
          },
        ]
      : []),
    {
      name: 'SettlementEdit',
      route: {
        path: '/my/settlements/:diningId/:settlementId/edit',
        defaultHistory: initialHistory(({ diningId, settlementId }) => [
          { activityName: 'Tabs', activityParams: { initialTab: 'my' } },
          { activityName: 'SettlementList', activityParams: { tab: 'receive' } },
          {
            activityName: 'SettlementStatus',
            activityParams: { diningId: diningId ?? '', settlementId: settlementId ?? '' },
          },
        ]),
      },
    },
    {
      name: 'SettlementStatus',
      route: {
        path: '/my/settlements/:diningId/:settlementId',
        defaultHistory: initialHistory(() => [
          { activityName: 'Tabs', activityParams: { initialTab: 'my' } },
          { activityName: 'SettlementList', activityParams: { tab: 'receive' } },
        ]),
      },
    },
    {
      name: 'SettlementSend',
      route: {
        path: '/my/settlements/:diningId',
        defaultHistory: initialHistory(() => [
          { activityName: 'Tabs', activityParams: { initialTab: 'my' } },
          { activityName: 'SettlementList', activityParams: { tab: 'send' } },
        ]),
      },
    },
    {
      name: 'SettlementList',
      route: {
        path: '/my/settlements',
        defaultHistory: initialHistory(() => [
          { activityName: 'Tabs', activityParams: { initialTab: 'my' } },
        ]),
      },
    },
    { name: 'HomeDiningPreview', route: '/dev/home-dining' },
    { name: 'DiningSettlementPreview', route: '/dev/dining-settlement' },
    { name: 'DiningList', route: '/dining' },
    {
      name: 'SettlementCreate',
      route: {
        path: '/dining/:diningId/settlements/new',
        defaultHistory: initialHistory(({ diningId }) => [
          { activityName: 'DiningList', activityParams: {} },
          { activityName: 'DiningDetail', activityParams: { diningId: diningId ?? '' } },
        ]),
      },
    },
    {
      name: 'DiningDetail',
      route: {
        path: '/dining/:diningId',
        encode: diningRouteParams,
        decode: diningRouteParams,
        defaultHistory: initialHistory(() => [
          { activityName: 'Tabs', activityParams: { initialTab: 'community' } },
        ]),
      },
    },
    {
      name: 'DiningAttendance',
      route: {
        path: '/dining/:diningId/attendance',
        defaultHistory: initialHistory(({ diningId }) => [
          { activityName: 'DiningList', activityParams: {} },
          { activityName: 'DiningDetail', activityParams: { diningId: diningId ?? '' } },
        ]),
      },
    },
    { name: 'NotFound', route: '*' },
  ],
  transitionDuration: 350,
});

function reducedMotionPlugin() {
  return () => ({
    key: 'reduced-motion',
    wrapStack({
      stack,
      initialContext,
    }: {
      stack: { render: () => ReactNode };
      initialContext: unknown;
    }) {
      const context = isStackflowInitialContext(initialContext)
        ? initialContext
        : { platform: 'web' as const, reducedMotion: false };
      const reducedMotion = context.reducedMotion;

      return (
        <div
          data-platform={context.platform}
          data-reduced-motion={reducedMotion ? 'true' : 'false'}
        >
          {/* 제스처와 전환은 seedPlugin이 관리하므로 컨트롤러를 중복으로 감싸지 않습니다. */}
          <StudyProvider>{stack.render()}</StudyProvider>
        </div>
      );
    },
  });
}

function canonicalHistoryPlugin(): StackflowPlugin {
  return () => ({
    key: 'canonical-history',
    onInit: scheduleCanonicalPath,

    // history-sync 2는 전환이 끝난 Stack 변경에서 URL을 확정합니다.
    onChanged: scheduleCanonicalPath,
  });
}

function scheduleCanonicalPath() {
  queueMicrotask(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const url = new URL(window.location.href);

    if (url.pathname === '/' || !url.pathname.endsWith('/')) {
      return;
    }

    window.history.replaceState(
      window.history.state,
      '',
      `${url.pathname.replace(/\/+$/, '')}${url.search}${url.hash}`,
    );
  });
}

function isStackflowInitialContext(context: unknown): context is StackflowInitialContext {
  if (!context || typeof context !== 'object') {
    return false;
  }

  const candidate = context as Partial<StackflowInitialContext>;

  return (
    (candidate.platform === 'ios' ||
      candidate.platform === 'android' ||
      candidate.platform === 'web') &&
    typeof candidate.reducedMotion === 'boolean'
  );
}

export function createStackflowApp(
  options: { reducedMotion?: boolean; queryClient?: QueryClient | 'initial-context' } = {},
) {
  const config = options.reducedMotion
    ? { ...stackflowConfig, transitionDuration: 0 }
    : stackflowConfig;

  const historySync = historySyncPlugin({ config, fallbackActivity: () => 'NotFound' });
  const app = createStackflow({
    components: activityComponents,
    config,
    plugins: [
      basicRendererPlugin(),
      activityPopPlugin(),
      accountBoundaryPlugin(),
      notificationNavigationPlugin(),
      startupScreenPlugin(),
      historySync,
      ...(options.queryClient ? [nativeEntryGuard(options.queryClient, config.activities)] : []),
      seedPlugin(({ initialContext }) => ({
        theme:
          isStackflowInitialContext(initialContext) && initialContext.platform === 'android'
            ? 'android'
            : 'cupertino',
      })),
      reducedMotionPlugin(),
      canonicalHistoryPlugin(),
    ],
  });

  // Link 3은 탐색 플러그인의 URL resolver를 명시적으로 전달받습니다.
  return {
    ...app,
    Stack: (props: ComponentProps<typeof app.Stack>) => (
      <LinkUrlResolverProvider resolver={historySync.urlResolver}>
        <app.Stack {...props} />
      </LinkUrlResolverProvider>
    ),
  };
}
