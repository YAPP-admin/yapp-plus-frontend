/** 개발 검수와 Storybook에서만 사용할 가상 게시물과 반응 결과를 조합합니다. */
import { useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { vars } from '@seed-design/css/vars';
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
import { SNACKBAR_REGION_STYLE } from '@/shared/ui/snackbar-region';
import { PREVIEW_FLASH, PREVIEW_STUDY } from './moim-preview-scenarios';

const commentSnackbarOffset = vars.$dimension.x16;
const commentSnackbarRegionStyle = {
  ...SNACKBAR_REGION_STYLE,
  bottom: `calc(var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)) + ${commentSnackbarOffset})`,
  '--snackbar-region-offset': commentSnackbarOffset,
} as CSSProperties;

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
} as const;
type Example = keyof typeof examples;

function initialComments(example: Example): MoimPostComment[] {
  const { post } = examples[example];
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
    isMine: index === 3,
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

/** 예시를 바꾸면 이전 게시물의 스낵바도 함께 제거합니다. */
export function ReactionExample({ example }: { example: Example }) {
  return (
    <SnackbarProvider key={example} regionStyle={commentSnackbarRegionStyle}>
      <PostDetail example={example} />
    </SnackbarProvider>
  );
}

function PostDetail({ example }: { example: Example }) {
  const { post, liked: initiallyLiked, canLike, canComment } = examples[example];
  const [like, setLike] = useState({ liked: initiallyLiked, likeCount: post.likeCount });
  const [comments, setComments] = useState(() => initialComments(example));
  const [highlighted, setHighlighted] = useState<string>();
  const snackbar = useSnackbarAdapter();
  const nextCommentId = useRef(0);

  const createComment: MoimPostCommentInputProps['onCreateComment'] = ({ postId, body }) => {
    nextCommentId.current += 1;
    const id = `${postId}-local-${nextCommentId.current}`;
    const comment = { id, postId, body, author: viewer, createdAtLabel: '방금 전', isMine: true };
    setComments((current) => [comment, ...current]);
    setHighlighted(id);
    snackbar.create({
      render: () => (
        <Snackbar message="댓글을 업로드했어요" actionLabel="확인" onAction={snackbar.dismiss} />
      ),
      onClose: () => setHighlighted((current) => (current === id ? undefined : current)),
    });
  };

  return (
    <VStack width="full" minHeight="100dvh">
      <MoimPost
        post={{ ...post, likeCount: like.likeCount, commentCount: comments.length }}
        variant="detail"
        reactions={
          <MoimPostReactions
            postId={post.id}
            {...like}
            commentCount={comments.length}
            canLike={canLike}
            onToggleLike={() =>
              setLike(({ liked, likeCount }) => ({
                liked: !liked,
                likeCount: likeCount + (liked ? -1 : 1),
              }))
            }
          />
        }
      />
      <MoimPostComments comments={comments} highlightedCommentId={highlighted} />
      <Box
        position="sticky"
        bottom="var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px))"
      >
        <MoimPostCommentInput
          key={post.id}
          postId={post.id}
          canComment={canComment}
          onCreateComment={createComment}
        />
      </Box>
    </VStack>
  );
}
