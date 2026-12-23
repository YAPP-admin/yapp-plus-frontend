/** 본인 인증의 원본을 초안으로 복원하고 기존 게시물 ID로만 수정을 요청합니다. */
import { useState } from 'react';
import { Text } from '@yapp-plus/ui';
import type { MoimPostData } from '@/features/moim-post';
import {
  MoimPostEditor,
  validateMoimPostDraft,
  type MoimPostDraft,
  type MoimPostRequirements,
} from '@/features/moim-post-editor';
import {
  StudyCertForm,
  StudyCertSubmitButton,
  type StudyCertWeekOption,
} from '@/features/study-cert-form';

/** 유지할 기존 사진과 추가한 파일의 최종 반영은 상위 화면이 담당합니다. */
export type StudyCertEditSubmission = { postId: string; weekId: string; draft: MoimPostDraft };

type Props = {
  post: Pick<
    Extract<MoimPostData, { kind: 'certification' }>,
    'id' | 'weekId' | 'photos' | 'body' | 'isMine' | 'canEdit'
  >;
  weeks: readonly StudyCertWeekOption[];
  requirements: MoimPostRequirements;

  /** 실제 저장이 연결되기 전에는 초안 편집만 허용합니다. */
  onSubmit?: (submission: StudyCertEditSubmission) => void;
  onCancel: () => void;

  /** 요청 중 입력과 중복 제출을 제한합니다. */
  pending?: boolean;

  /** 저장 결과를 확인할 때까지 재제출을 제한합니다. */
  blocked?: boolean;

  /** 저장 실패 안내를 초안과 함께 표시합니다. */
  error?: string;
};

/** 작성 권한과 무관하게 해당 게시물의 본인 여부와 수정 허용값을 적용합니다. */
export function StudyCertEditPage(props: Props) {
  return <EditForm key={props.post.id} {...props} />;
}

function EditForm({
  post,
  weeks,
  requirements,
  onSubmit,
  onCancel,
  pending = false,
  blocked = false,
  error,
}: Props) {
  const [draft, setDraft] = useState<MoimPostDraft>({
    body: post.body,
    savedPhotos: post.photos,
    photos: [],
  });
  const errors = validateMoimPostDraft(draft, requirements);
  const [weekId, setWeekId] = useState(post.weekId);
  const canSubmit =
    !pending &&
    !blocked &&
    post.isMine &&
    post.canEdit &&
    weeks.some((week) => week.id === weekId) &&
    !errors.photos &&
    !errors.body;
  let submitLabel = onSubmit ? '수정 완료' : '저장 준비 중';

  if (pending) {
    submitLabel = '저장 중';
  }

  return (
    <StudyCertForm
      title="인증 수정"
      weeks={weeks}
      weekId={weekId}
      onWeekChange={pending ? () => {} : setWeekId}
      onSubmit={() => {
        if (canSubmit && onSubmit) {
          onSubmit({ postId: post.id, weekId, draft });
        }
      }}
      onCancel={onCancel}
      editor={
        <>
          <div inert={pending}>
            <MoimPostEditor
              {...requirements}
              value={draft}
              onChange={setDraft}
              bodyPlaceholder="활동 내용을 입력해 주세요"
            />
          </div>
          {error && (
            <Text as="p" role="alert">
              {error}
            </Text>
          )}
        </>
      }
    >
      <StudyCertSubmitButton type="submit" disabled={!canSubmit || !onSubmit}>
        {submitLabel}
      </StudyCertSubmitButton>
    </StudyCertForm>
  );
}
