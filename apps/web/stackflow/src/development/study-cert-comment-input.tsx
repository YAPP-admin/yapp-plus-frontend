/** 개발 앱의 댓글 입력창을 키보드와 안전 영역에 맞춥니다. */
import { Box } from '@seed-design/react';
import { MoimPostCommentInput, type MoimPostCommentInputProps } from '@/features/moim-post';
import { useCommentInputContainer } from './use-comment-input-container';

type Props = {
  postId: string;
  edit?: MoimPostCommentInputProps['edit'];
  draft: string;
  onDraftChange: (value: string) => void;
  closed: boolean;
  submitting: boolean;
  onSubmit: (body: string) => void;
  onHeightChange: (height: number) => void;
};

/** 초안은 상위 화면이 소유하고 입력 영역의 위치와 높이를 처리합니다. */
export function StudyCertCommentInput({
  postId,
  draft,
  edit,
  onDraftChange,
  closed,
  submitting,
  onSubmit,
  onHeightChange,
}: Props) {
  const inputContainer = useCommentInputContainer(onHeightChange);

  return (
    <Box
      ref={inputContainer}
      mt="auto"
      position="sticky"
      bottom="0"
      bg="bg.layerDefault"
      pb="max(var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)), 100dvh - var(--comment-visible-bottom, 100dvh))"
    >
      <MoimPostCommentInput
        postId={postId}
        edit={edit}
        canComment={!closed}
        submitting={submitting}
        maxGraphemeCount={200}
        draft={{ value: draft, onChange: onDraftChange }}
        onCreateComment={({ body }) => onSubmit(body)}
      />
    </Box>
  );
}
