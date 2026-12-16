/** 팀 인증 사진 한 장을 선택하고, 선택 시작과 준비 실패를 호출별로 기록한다. */
import { useQueryClient } from '@tanstack/react-query';
import { find5Options } from '@yapp-plus/api/generated';
import type { PickPhotosInput } from '@yapp-plus/app-bridge';
import { captureAnalyticsEvent } from '@/shared/lib/analytics/capture';
import { getPhotoPickerFailureType, usePhotoPicker } from '@/shared/lib/use-photo-picker';
import { createTeamCertStartedEvent, createTeamCertUploadFailedEvent } from './analytics';
import type { SubmissionApiOptions } from './use-photo-submission';

/** 준비된 사진만 호출 화면에 넘긴다. 초안 저장과 화면 이동은 호출 화면이 담당한다. */
export function useTeamPhotoPicker({
  sessionId,
  apiOptions,
  onPrepared,
}: {
  sessionId: number;
  apiOptions: SubmissionApiOptions;
  onPrepared: (file: File) => void;
}) {
  const client = useQueryClient();
  const photo = usePhotoPicker(([file]) => {
    if (file) {
      onPrepared(file);
    }
  });

  function pick(source: PickPhotosInput['source']) {
    const team = client.getQueryData(find5Options({ ...apiOptions, path: { sessionId } }).queryKey);
    captureAnalyticsEvent(client, createTeamCertStartedEvent(sessionId, team?.teamId));
    photo.pick(
      { source, maxFiles: 1 },
      {
        onSuccess(failureMessage) {
          // 선택 취소는 안내 없이 끝나며, 개별 사진 준비 실패만 안내가 남는다.
          if (failureMessage) {
            captureAnalyticsEvent(client, createTeamCertUploadFailedEvent('processing_failed'));
          }
        },
        onError(error) {
          captureAnalyticsEvent(
            client,
            createTeamCertUploadFailedEvent(getPhotoPickerFailureType(error)),
          );
        },
      },
    );
  }

  return { pick, isPending: photo.isPending, error: photo.error };
}
