/** 주차 선택과 인증 초안을 관리하고 공개 확인을 마친 값만 상위로 전달합니다. */
import { useState } from 'react';
import { AlertDialog, Portal, ResponsivePair } from '@seed-design/react';
import { ActionButton, Text } from '@yapp-plus/ui';
import {
  StudyCertForm,
  StudyCertSubmitButton,
  type StudyCertWeekOption,
} from '@/features/study-cert-form';
import {
  MoimPostEditor,
  validateMoimPostDraft,
  type MoimPostDraft,
  type MoimPostRequirements,
} from '@/features/moim-post-editor';
import * as styles from './study-cert-compose-page.css';

export type { StudyCertWeekOption };

/** 등록된 사진의 표시와 수명 관리는 제출을 받은 상위 화면이 담당합니다. */
export type StudyCertSubmission = { studyId: string; weekId: string; draft: MoimPostDraft };

/** initialWeekId는 진입한 소모임의 이번 주이며 onCancel은 작성 화면을 종료합니다. */
export type StudyCertComposePageProps = {
  studyId: string;
  weeks: readonly StudyCertWeekOption[];
  initialWeekId: string;
  requirements: MoimPostRequirements;
  canCreateCertification: boolean;

  /** 사진 전송과 최종 등록이 끝날 때까지 같은 초안으로 입력을 고정합니다. */
  pending?: boolean;
  error?: string;

  /** 실제 전송에 필요한 파일 제한은 검수 패널에 적용하지 않습니다. */
  validateFile?: (file: File) => string | undefined;
  onSubmit: (submission: StudyCertSubmission) => void;
  onCancel: () => void;
};

/** 확인창 취소 시 선택과 초안을 보존하고 최종 확인에서만 등록을 요청합니다. */
export function StudyCertComposePage({
  studyId,
  weeks,
  initialWeekId,
  requirements,
  canCreateCertification,
  pending = false,
  error,
  validateFile,
  onSubmit,
  onCancel,
}: StudyCertComposePageProps) {
  const [weekId, setWeekId] = useState(initialWeekId);
  const [draft, setDraft] = useState<MoimPostDraft>({ photos: [], body: '' });
  const [confirming, setConfirming] = useState(false);
  const selected = weeks.find((week) => week.id === weekId);
  const errors = validateMoimPostDraft(draft, requirements);

  if (validateFile && !errors.photos) {
    const invalid = draft.photos.map(({ file }) => validateFile(file)).find(Boolean);

    if (invalid) {
      errors.photos = invalid;
    }
  }
  const canSubmit =
    !pending && canCreateCertification && !!selected && !errors.photos && !errors.body;

  return (
    <StudyCertForm
      title="인증하기"
      weekId={weekId}
      weeks={weeks}
      pending={pending}
      onWeekChange={setWeekId}
      onCancel={onCancel}
      editor={
        <>
          <div inert={pending}>
            <MoimPostEditor
              {...requirements}
              errors={errors.photos && draft.photos.length ? { photos: errors.photos } : undefined}
              value={draft}
              onChange={setDraft}
              bodyPlaceholder="활동 내용을 입력해 주세요"
            />
          </div>
          {error && (
            <Text as="p" role="alert" color="fg.critical" textStyle="t4Regular">
              {error}
            </Text>
          )}
        </>
      }
    >
      <AlertDialog.Root open={confirming} onOpenChange={(open) => setConfirming(open && canSubmit)}>
        <AlertDialog.Trigger asChild>
          <StudyCertSubmitButton
            type="button"
            disabled={!canSubmit}

            // 터치 시 버튼을 자동 포커스하지 않는 WebKit에서도 확인 취소 후 이 버튼으로 복귀합니다.
            onClick={(event) => event.currentTarget.focus({ preventScroll: true })}
          >
            {pending ? '올리는 중' : '올리기'}
          </StudyCertSubmitButton>
        </AlertDialog.Trigger>
        <Portal>
          <AlertDialog.Positioner className={styles.dialog}>
            <AlertDialog.Backdrop />
            <AlertDialog.Content>
              <AlertDialog.Header>
                <AlertDialog.Title>인증 게시물을 올릴까요?</AlertDialog.Title>
                <AlertDialog.Description>YAPP 멤버 모두에게 공개돼요.</AlertDialog.Description>
              </AlertDialog.Header>
              <AlertDialog.Footer>
                <ResponsivePair gap="x2">
                  <AlertDialog.Action asChild>
                    <ActionButton type="button" variant="neutralWeak" size="medium">
                      취소
                    </ActionButton>
                  </AlertDialog.Action>
                  <ActionButton
                    type="button"
                    variant="neutralSolid"
                    size="medium"
                    disabled={!canSubmit || !confirming}
                    onClick={() => {
                      if (!confirming || !canSubmit) {
                        return;
                      }
                      setConfirming(false);
                      onSubmit({ studyId, weekId, draft });
                    }}
                  >
                    올리기
                  </ActionButton>
                </ResponsivePair>
              </AlertDialog.Footer>
            </AlertDialog.Content>
          </AlertDialog.Positioner>
        </Portal>
      </AlertDialog.Root>
    </StudyCertForm>
  );
}
