/** 개발 검수와 Storybook에서만 사용할 가상 게시물과 반응 결과를 조합합니다. */
import { useEffect, useRef, useState } from 'react';
import { Box, VStack } from '@seed-design/react';
import {
  RadioGroup,
  RadioGroupItem,
  Snackbar,
  SnackbarProvider,
  Text,
  useSnackbarAdapter,
} from '@yapp-plus/ui';
import {
  MoimPost,
  MoimPostComments,
  MoimPostCommentInput,
  MoimPostReactions,
  type MoimPostComment,
  type MoimPostData,
  type MoimPostCommentInputProps,
} from '@/features/moim-post';
import { getPositionProfileImage } from '@/shared/lib/position-profile-image';
import { useScreenActiveContext } from '@/shared/lib/screen-activity';
import { SNACKBAR_REGION_STYLE } from '@/shared/ui/snackbar-region';
import { PREVIEW_FLASH, PREVIEW_STUDY } from './moim-preview-scenarios';

const author = { name: '최야뿌', profileImageSrc: getPositionProfileImage('MOBILE') };
const viewer = { name: '김야뿌', profileImageSrc: getPositionProfileImage('DESIGN') };
const certification: MoimPostData = {
  id: 'study-post',
  kind: 'certification',
  studyId: PREVIEW_STUDY.id,
  weekId: 'week-6',
  weekLabel: '6주차',
  author,
  createdAtLabel: '04.08 (수) 22:40',
  photos: [1, 2, 3].map((n) => ({
    src: '/images/home/team-session-sample-photo.png',
    alt: `활동 현장 ${n}`,
  })),
  body: '5장 같이 읽고 각자 리팩터링한 코드 리뷰했어요. 다음 주는 Reducer 테스트!',
  likeCount: 4,
  commentCount: 3,
  isMine: false,
  canEdit: false,
  canDelete: false,
};
const memory: MoimPostData = {
  id: 'flash-post',
  kind: 'memory',
  flashId: PREVIEW_FLASH.id,
  author: viewer,
  createdAtLabel: '03.14 (토) 18:20',
  photos: certification.photos,
  body: '처음 해본 게임인데 다들 너무 잘해서 놀랐어요 ㅋㅋ 다음에 또 해요!',
  likeCount: 6,
  commentCount: 4,
  isMine: true,
  canEdit: false,
  canDelete: false,
};

const base = { post: certification, liked: false, canLike: true, canComment: true };
const examples = {
  certification: { ...base, label: '활동 인증 · 기본' },
  liked: {
    ...base,
    label: '활동 인증 · 좋아요 선택',
    liked: true,
    post: { ...certification, likeCount: 5 },
  },
  empty: {
    ...base,
    label: '활동 인증 · 댓글 없음',
    post: { ...certification, likeCount: 0, commentCount: 0 },
  },
  memory: { ...base, label: '번개 기록 · 기본', post: memory },
  likeOnly: { ...base, label: '좋아요만 허용', canComment: false },
  commentOnly: { ...base, label: '댓글만 허용', canLike: false },
  readOnly: { ...base, label: '모두 비허용', canLike: false, canComment: false },
  long: { ...base, label: '긴 댓글' },
  own: { ...base, label: '내 댓글 여러 개', post: { ...certification, commentCount: 4 } },
  editOnly: { ...base, label: '수정만 허용', post: { ...certification, commentCount: 4 } },
  deleteOnly: { ...base, label: '삭제만 허용', post: { ...certification, commentCount: 4 } },
  manageDisabled: {
    ...base,
    label: '댓글 관리 비허용',
    post: { ...certification, commentCount: 4 },
  },
  manageWithoutCreate: {
    ...base,
    label: '작성 불가 · 관리 허용',
    canComment: false,
    post: { ...certification, commentCount: 4 },
  },
} as const;
type Example = keyof typeof examples;

function initialComments(
  example: Example,
  post: MoimPostData = examples[example].post,
): MoimPostComment[] {
  const flash = post.kind === 'memory';
  const rows = [
    [
      '정야뿌',
      'MOBILE',
      '1분 전',
      flash ? '다음에도 같이 해요!' : '오늘 코드 리뷰 진짜 도움 됐어요!',
    ],
    ['이야뿌', 'MOBILE', '2시간 전', flash ? '재밌었어요!' : '다음 주 발제 제가 할게요 🙋'],
    ['강야뿌', 'WEB', '1일 전', flash ? '사진 고마워요.' : '노션 정리 공유 부탁드려요'],
    [viewer.name, 'DESIGN', '2일 전', '다음엔 제가 이길게요!'],
  ] as const;
  return rows.slice(0, post.commentCount).map(([name, position, createdAtLabel, body], index) => ({
    id: `${post.id}-${index}`,
    postId: post.id,
    author: { name, profileImageSrc: getPositionProfileImage(position) },
    createdAtLabel,
    body: example === 'long' && index === 0 ? body.repeat(40) : body,
    isMine: index === 3 || (example === 'own' && index === 2),
    canEdit: example !== 'deleteOnly' && example !== 'manageDisabled',
    canDelete: example !== 'editOnly' && example !== 'manageDisabled',
  }));
}

function isExample(id: string): id is Example {
  return Object.hasOwn(examples, id);
}

/** 역할과 무관한 검수 가정을 선택하며 전환 시 초안·반응·완료 안내를 함께 폐기합니다. */
export function MoimPostReactionsPreview() {
  const [example, setExample] = useState<Example>('certification');
  return (
    <VStack as="section" gap="x4" aria-label="게시물 반응 검수">
      <VStack px="x5" gap="x2">
        <Text as="h2" textStyle="t5Bold">
          게시물 반응 검수
        </Text>
        <RadioGroup
          label="반응 검수 예시"
          description="좋아요와 댓글 허용 여부는 역할과 별개인 검수 가정입니다."
          value={example}
          onValueChange={(id) => {
            if (isExample(id)) {
              setExample(id);
            }
          }}
        >
          {Object.entries(examples).map(([id, item]) => (
            <RadioGroupItem key={id} value={id} label={item.label} />
          ))}
        </RadioGroup>
      </VStack>
      <ReactionExample example={example} />
    </VStack>
  );
}

type DetailProps = { example: Example; connected?: Connection };

/** 예시를 바꾸면 이전 게시물의 스낵바도 함께 제거합니다. */
export function ReactionExample({ example, connected }: DetailProps) {
  const [bottom, setBottom] = useState<number>();
  return (
    <SnackbarProvider key={example} regionStyle={{ ...SNACKBAR_REGION_STYLE, bottom }}>
      <PostDetail example={example} connected={connected} onHeightChange={setBottom} />
    </SnackbarProvider>
  );
}

export type Feedback = { liked: boolean; likeCount: number; comments: MoimPostComment[] };
type Connection = {
  post: MoimPostData;
  canLike: boolean;
  canComment: boolean;
  feedback?: Feedback;
  update: (next: Feedback) => void;
  render: (reactions: React.ReactNode) => React.ReactNode;
};
/** 실제 검수 탐색에서는 게시물별 반응을 상위에 보존하고 입력 초안만 상세에서 관리합니다. */
function PostDetail({
  example,
  connected,
  onHeightChange,
}: DetailProps & {
  onHeightChange: (height: number) => void;
}) {
  const { post, canLike, canComment } = connected ?? examples[example];
  const [local, setLocal] = useState<Feedback>(() => ({
    liked: examples[example].liked,
    likeCount: post.likeCount,
    comments: initialComments(example, post),
  }));
  const state = connected?.feedback ?? local;
  const { comments, liked, likeCount } = state;
  const update = connected?.update ?? setLocal;
  function setComments(change: (rows: MoimPostComment[]) => MoimPostComment[]) {
    update({ ...state, comments: change(comments) });
  }
  const [highlighted, setHighlighted] = useState<string>();
  const [editingId, setEditingId] = useState<string>();
  const snackbar = useSnackbarAdapter();

  const noticeSequence = useRef(0);
  const inputContainer = useCommentInputContainer(onHeightChange);

  const createComment: MoimPostCommentInputProps['onCreateComment'] = ({ postId, body }) => {
    const id = crypto.randomUUID();
    const comment = {
      id,
      postId,
      body,
      author: viewer,
      createdAtLabel: '방금 전',
      isMine: true,
      canEdit: example !== 'deleteOnly' && example !== 'manageDisabled',
      canDelete: example !== 'editOnly' && example !== 'manageDisabled',
    };
    setComments((current) => [comment, ...current]);
    notify('댓글을 업로드했어요', id);
  };

  const editing = comments.find(
    (comment) => comment.id === editingId && comment.isMine && comment.canEdit,
  );
  const notify = (message: string, id?: string) => {
    noticeSequence.current += 1;
    const sequence = noticeSequence.current;
    snackbar.dismiss();
    setHighlighted(id);
    snackbar.create({
      render: () => <Snackbar message={message} actionLabel="확인" onAction={snackbar.dismiss} />,
      onClose: () => {
        if (noticeSequence.current === sequence) {
          setHighlighted(undefined);
        }
      },
    });
  };
  const startEdit = (id: string) => {
    const target = comments.find((comment) => comment.id === id);
    if ((!editing || editingId === id) && target?.isMine && target.canEdit) {
      setEditingId(id);
    }
  };
  const editComment = ({ commentId, body }: { commentId: string; body: string }) => {
    const target = comments.find((comment) => comment.id === commentId);
    if (editingId !== commentId || !target?.isMine || !target.canEdit) {
      return;
    }
    setComments((current) =>
      current.map((comment) => (comment.id === commentId ? { ...comment, body } : comment)),
    );
    setEditingId(undefined);
    notify('댓글을 수정했어요', commentId);
  };
  const deleteComment = (id: string) => {
    const target = comments.find((comment) => comment.id === id);
    if (!target?.isMine || !target.canDelete) {
      return;
    }
    setComments((current) => current.filter((comment) => comment.id !== id));
    if (editingId === id) {
      setEditingId(undefined);
    }
    notify('댓글을 삭제했어요');
    requestAnimationFrame(() => inputContainer.current?.querySelector('textarea')?.focus());
  };

  const reactions = (
    <MoimPostReactions
      postId={post.id}
      liked={liked}
      likeCount={likeCount}
      commentCount={comments.length}
      canLike={canLike}
      onToggleLike={() => {
        if (canLike) {
          update({ ...state, liked: !liked, likeCount: likeCount + (liked ? -1 : 1) });
        }
      }}
    />
  );
  return (
    <VStack width="full" minHeight="calc(100dvh - var(--seed-safe-area-top, 0px))">
      {connected ? (
        connected.render(reactions)
      ) : (
        <MoimPost
          post={{ ...post, likeCount, commentCount: comments.length }}
          variant="detail"
          reactions={reactions}
        />
      )}
      <MoimPostComments
        comments={comments}
        highlightedCommentId={highlighted}
        editingCommentId={editing?.id}
        onStartEdit={startEdit}
        onDeleteComment={deleteComment}
      />
      <Box
        ref={inputContainer}
        position="sticky"
        bottom="0"
        bg="bg.layerDefault"
        pb="max(var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)), 100dvh - var(--comment-visible-bottom, 100dvh))"
      >
        <MoimPostCommentInput
          key={post.id}
          postId={post.id}
          canComment={canComment}
          onCreateComment={createComment}
          edit={
            editing
              ? {
                  comment: editing,
                  onEditComment: editComment,
                  onCancel: () => setEditingId(undefined),
                }
              : undefined
          }
        />
      </Box>
    </VStack>
  );
}

function useCommentInputContainer(onHeightChange: (height: number) => void) {
  const active = useScreenActiveContext();
  const inputContainer = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const input = inputContainer.current;
    if (!active || !input) {
      return undefined;
    }
    // iOS WebView가 키보드를 따라 이미 이동한 거리만큼은 다시 보정하지 않습니다.
    const viewport = window.visualViewport;
    let frame: number | undefined;
    const syncViewport = () => {
      const visibleBottom =
        viewport?.scale === 1 ? `${viewport.offsetTop + viewport.height}px` : '100dvh';
      input.style.setProperty('--comment-visible-bottom', visibleBottom);
    };
    const scheduleViewportSync = () => {
      if (frame !== undefined) {
        return;
      }
      frame = requestAnimationFrame(() => {
        frame = undefined;
        syncViewport();
      });
    };
    syncViewport();
    viewport?.addEventListener('resize', scheduleViewportSync);
    viewport?.addEventListener('scroll', scheduleViewportSync);
    // 여러 줄 초안과 수정 안내, 하단 여백을 포함한 입력 영역 위에 스낵바를 띄웁니다.
    const observer = new ResizeObserver(() => onHeightChange(input.offsetHeight));
    observer.observe(input, { box: 'border-box' });
    return () => {
      observer.disconnect();
      viewport?.removeEventListener('resize', scheduleViewportSync);
      viewport?.removeEventListener('scroll', scheduleViewportSync);
      if (frame !== undefined) {
        cancelAnimationFrame(frame);
      }
    };
  }, [active, onHeightChange]);

  return inputContainer;
}
