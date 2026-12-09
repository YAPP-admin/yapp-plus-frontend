import { useActivity, useActivityParams, useFlow, useStepFlow } from '@stackflow/react';
import { Snackbar, useSnackbarAdapter } from '@yapp-plus/ui';
import { useTeamAttendancePhotoDraft } from '@/pages/team-attendance-upload';
import { useQueryClient } from '@tanstack/react-query';
import { getTeamCertStartedProperties } from '@/features/team-attendance';
import { captureAnalyticsEvent } from '@/shared/lib/analytics/capture';
import { getPhotoPickerFailureType, usePhotoPicker } from '@/shared/lib/use-photo-picker';
import {
  AttendanceCodeSheet,
  AttendanceReportSheet,
  TeamGuideSheet,
  type AttendanceReportStep,
} from '@/pages/home';
import { NotFoundActivity } from './activities';
import { useNativeAuthSession } from '@/features/auth';
import { staticContentEnabled } from '@/features/static-content';
import { teamPhotoDevelopmentEnabled } from './team-photo-development';

export function AttendanceCodeActivity() {
  const { isActive } = useActivity();
  const flow = useFlow();
  return (
    <AttendanceCodeSheet
      open={isActive}
      onOpenChange={(open) => {
        if (!open && isActive) {
          flow.pop();
        }
      }}
      onComplete={() => flow.replace('AttendanceComplete', {})}
    />
  );
}

export function AttendanceReportActivity() {
  const { isActive } = useActivity();
  const flow = useFlow();
  const snackbar = useSnackbarAdapter();
  const funnel = useAttendanceReportFunnel();
  return (
    <AttendanceReportSheet
      open={isActive}
      step={funnel.step}
      onEditStep={funnel.edit}
      onReasonStep={funnel.next}
      onTypeStep={funnel.back}
      onOpenChange={(open) => {
        if (!open && isActive) {
          flow.pop();
        }
      }}
      onComplete={() => {
        flow.pop();
        snackbar.create({
          render: () => (
            <Snackbar
              message="출결 보고를 완료했어요"
              actionLabel="확인"
              onAction={() => snackbar.dismiss()}
            />
          ),
        });
      }}
    />
  );
}

/** 보고 유형·사유 단계의 이력만 현재 Activity 안에 남겨 닫기와 재진입 시 초안을 폐기합니다. */
function useAttendanceReportFunnel() {
  const activity = useActivity();
  const stepFlow = useStepFlow('AttendanceReport');
  const latestStep = activity.steps.filter((item) => item.id !== activity.id).at(-1);
  const step = readAttendanceReportStep(latestStep?.params);

  return {
    step,
    edit: () => stepFlow.pushStep({ step: 'type' }, { targetActivityId: activity.id }),
    next: () => stepFlow.pushStep({ step: 'reason' }, { targetActivityId: activity.id }),
    back: () => {
      if (step === 'reason' || step === 'type') {
        stepFlow.popStep({ targetActivityId: activity.id });
      }
    },
  };
}

function readAttendanceReportStep(params: unknown): AttendanceReportStep {
  if (params && typeof params === 'object' && 'step' in params) {
    if (params.step === 'reason' || params.step === 'type') {
      return params.step;
    }
  }
  return 'entry';
}

export function TeamAttendanceGuideActivity() {
  const { phase, apiOptions } = useNativeAuthSession();
  const queryClient = useQueryClient();
  const { isActive } = useActivity();
  const { sessionId } = useActivityParams<'TeamAttendanceGuide'>();
  const flow = useFlow();
  const { setPhoto } = useTeamAttendancePhotoDraft();
  const photo = usePhotoPicker(([file]) => {
    if (!file) {
      return;
    }
    setPhoto(file);
    flow.replace('TeamAttendanceUpload', { sessionId });
  });
  if (
    !sessionId ||
    staticContentEnabled() ||
    (phase !== 'SIGNED_IN' && !teamPhotoDevelopmentEnabled())
  ) {
    return <NotFoundActivity />;
  }
  return (
    <TeamGuideSheet
      open={isActive}
      onOpenChange={(open) => {
        if (!open && isActive) {
          flow.pop();
        }
      }}
      onPhotoSource={(source) => {
        captureAnalyticsEvent(queryClient, {
          name: 'team_cert_started',
          properties: getTeamCertStartedProperties(queryClient, apiOptions, Number(sessionId)),
        });
        photo.pick(
          { source, maxFiles: 1 },
          {
            onSuccess: (failureMessage) => {
              if (failureMessage) {
                captureAnalyticsEvent(queryClient, {
                  name: 'team_cert_upload_failed',
                  properties: { error_type: 'processing_failed' },
                });
              }
            },
            onError: (error) => {
              captureAnalyticsEvent(queryClient, {
                name: 'team_cert_upload_failed',
                properties: {
                  error_type: getPhotoPickerFailureType(error),
                },
              });
            },
          },
        );
      }}
      isPhotoPending={photo.isPending}
      photoError={photo.error}
    />
  );
}
