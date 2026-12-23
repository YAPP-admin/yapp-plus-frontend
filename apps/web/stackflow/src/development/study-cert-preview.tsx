/** 소모임 인증 등록·상세·수정·삭제와 활동 목록을 개발 화면 안에서만 연결합니다. */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Box, Text } from '@seed-design/react';
import { Snackbar, SnackbarProvider, useSnackbarAdapter } from '@yapp-plus/ui';
import { ReactionExample, type Feedback } from './moim-post-reactions-preview';
import type { MoimPostDraft } from '@/features/moim-post-editor';
import { StudyCertEditPage, type StudyCertEditSubmission } from '@/pages/study-cert-edit';
import { StudyCertComposePage, type StudyCertSubmission } from '@/pages/study-cert-compose';
import {
  StudyActivity,
  StudyCertDetail,
  studyActivityPostsFixture,
  studyActivityWeeksFixture,
  type StudyCertificationPost,
} from '@/pages/study-detail';
import { getPositionProfileImage } from '@/shared/lib/position-profile-image';
import { SNACKBAR_REGION_STYLE } from '@/shared/ui/snackbar-region';
import * as styles from './study-cert-preview.css';
import type { MoimPreviewScenario } from './moim-preview-scenarios';

type Props = {
  study: Extract<MoimPreviewScenario['data'], { kind: 'study' }>;
  initialPosts?: readonly StudyCertificationPost[];
};

/** 검수 예시에서 허용한 주차만 지정한 순서로 제공합니다. */
export const certificationWeeks = [
  'week-6',
  'week-5',
  'week-4',
  'week-3',
  'week-2',
  'week-1',
].flatMap((id) => studyActivityWeeksFixture.filter((week) => week.id === id));

export type Screen =
  | { kind: 'list' }
  | { kind: 'compose'; studyId: string; weekId: string }
  | { kind: 'detail'; postId: string }
  | { kind: 'edit'; postId: string; fromDetail: boolean };

const currentWeekResult = { id: 'week-6', registered: 'done', deleted: 'pending' } as const;

function revokePhotos(photos: StudyCertificationPost['photos']) {
  photos.forEach(({ src }) => URL.revokeObjectURL(src));
}

/** 초기 게시물은 진입 시 한 번 읽고 검수 예시 초기화 시 완료 알림과 등록 사진을 정리합니다. */
export function StudyCertPreview({ study, initialPosts }: Props) {
  return (
    <SnackbarProvider regionStyle={SNACKBAR_REGION_STYLE}>
      <Box as="section" aria-label="소모임 활동 인증 검수">
        <Box px="x5" py="x3">
          <Text as="h2" textStyle="t5Bold">
            {study.title} · 활동 인증 검수
          </Text>
          <Text as="p" textStyle="t3Regular" color="fg.neutralSubtle">
            검수 가정: 새 인증 수정 {study.canEditNewCertification ? '가능' : '불가'} · 삭제{' '}
            {study.canDeleteNewCertification ? '가능' : '불가'} · 삭제 후 이번 주 도장은 대기로
            바뀌고 지난주 도장은 유지됩니다.
          </Text>
        </Box>
        <StudyCertFlow study={study} initialPosts={initialPosts} />
      </Box>
    </SnackbarProvider>
  );
}

function StudyCertFlow({ study, initialPosts }: Props) {
  const [target, setTarget] = useState<Screen>({ kind: 'list' });
  const data = useCertData(initialPosts);

  // 독립 검수에서는 삭제된 버튼 대신 새 패널로 키보드 포커스를 돌립니다.
  const panelRef = useRef<HTMLElement>(null);
  const previousTargetRef = useRef(target);

  useLayoutEffect(() => {
    if (previousTargetRef.current === target) {
      return;
    }
    previousTargetRef.current = target;
    panelRef.current?.focus();
  }, [target]);

  return (
    <CertScreen ref={panelRef} study={study} data={data} target={target} setTarget={setTarget} />
  );
}

/** 등록 사진과 반응은 검수 흐름을 벗어날 때 함께 폐기합니다. */
export function useCertData(initialPosts: Props['initialPosts'] = studyActivityPostsFixture) {
  const [posts, setPosts] = useState(initialPosts);
  const [weeks, setWeeks] = useState(studyActivityWeeksFixture);
  const [feedback, setFeedback] = useState<Record<string, Feedback>>({});
  const nextIdRef = useRef(0);
  const localPhotosRef = useRef(new Map<string, StudyCertificationPost['photos']>());
  useEffect(() => {
    const owned = localPhotosRef.current;

    return () => owned.forEach(revokePhotos);
  }, []);

  function clear() {
    localPhotosRef.current.forEach(revokePhotos);
    localPhotosRef.current.clear();
    setFeedback({});
    setPosts(initialPosts);
    setWeeks(studyActivityWeeksFixture);
  }

  return {
    posts,
    setPosts,
    weeks,
    setWeeks,
    localPhotos: localPhotosRef,
    nextId: nextIdRef,
    feedback,
    setFeedback,
    clear,
  };
}

/** 독립 검수와 Stackflow에서 같은 등록·수정·삭제 처리를 사용합니다. */
export function CertScreen({
  ref,
  study,
  data,
  target,
  setTarget,
  onCancel,
  noticeAdapter,
}: {
  ref?: React.Ref<HTMLElement>;
  study: Props['study'];
  data: ReturnType<typeof useCertData>;
  target: Screen;
  setTarget: (target: Screen) => void;
  onCancel?: () => void;
  noticeAdapter?: ReturnType<typeof useSnackbarAdapter>;
}) {
  const { posts, setPosts, weeks, setWeeks, localPhotos, nextId, feedback, setFeedback } = data;
  const openedPost =
    target.kind === 'detail' || target.kind === 'edit'
      ? posts.find((post) => post.studyId === study.id && post.id === target.postId)
      : undefined;
  const snackbar = useSnackbarAdapter();
  function changeScreen(next: Screen = { kind: 'list' }) {
    snackbar.dismiss();
    setTarget(next);
  }

  function complete(weekId: string, action: 'registered' | 'deleted', message: string) {
    // 게시물 수와 무관하게 검수 예시에 지정한 주차와 도장 결과만 반영합니다.
    if (weekId === currentWeekResult.id) {
      setWeeks((current) =>
        current.map((item) =>
          item.id === weekId ? { ...item, stamp: currentWeekResult[action] } : item,
        ),
      );
    }
    changeScreen();
    notify(message);
  }

  function notify(message: string) {
    const adapter = noticeAdapter ?? snackbar;
    adapter.create({
      render: () => <Snackbar message={message} actionLabel="확인" onAction={adapter.dismiss} />,
    });
  }

  function deletePost(postId: string) {
    const post = posts.find((item) => item.studyId === study.id && item.id === postId);

    if (!post?.isMine || !post.canDelete) {
      return;
    }

    const photos = localPhotos.current.get(postId);

    if (photos) {
      revokePhotos(photos);
      localPhotos.current.delete(postId);
    }
    setFeedback((current) => {
      return Object.fromEntries(Object.entries(current).filter(([id]) => id !== postId));
    });
    setPosts((current) => current.filter((item) => item !== post));
    complete(post.weekId, 'deleted', '인증 게시물을 삭제했어요');
  }

  function savePhotos(postId: string, draft: MoimPostDraft) {
    const saved = draft.savedPhotos ?? [];
    const owned = localPhotos.current.get(postId) ?? [];
    const retained = new Set(saved.map((photo) => photo.src));
    revokePhotos(owned.filter(({ src }) => !retained.has(src)));
    const local = new Set(owned.map((photo) => photo.src));
    const existing = saved.map((photo, index) =>
      local.has(photo.src) ? { ...photo, alt: `활동 인증 사진 ${index + 1}` } : photo,
    );
    const added = draft.photos.map(({ file }, index) => ({
      src: URL.createObjectURL(file),
      alt: `활동 인증 사진 ${saved.length + index + 1}`,
    }));
    localPhotos.current.set(postId, [...existing.filter(({ src }) => local.has(src)), ...added]);

    return [...existing, ...added];
  }

  function openEdit(postId: string) {
    const post = posts.find((item) => item.studyId === study.id && item.id === postId);

    if (post?.isMine && post.canEdit) {
      changeScreen({ kind: 'edit', postId, fromDetail: target.kind === 'detail' });
    }
  }

  function edit({ postId, weekId, draft }: StudyCertEditSubmission) {
    const week = certificationWeeks.find((item) => item.id === weekId);

    if (
      target.kind !== 'edit' ||
      openedPost?.id !== postId ||
      !openedPost.isMine ||
      !openedPost.canEdit ||
      !week
    ) {
      return;
    }
    const updated = {
      ...openedPost,
      weekId,
      weekLabel: week.weekLabel,
      body: draft.body,
      photos: savePhotos(postId, draft),
    };
    setPosts((current) => current.map((post) => (post === openedPost ? updated : post)));
    changeScreen({ kind: 'detail', postId });
    notify('인증 게시물을 수정했어요');
  }

  function register({ studyId, weekId, draft }: StudyCertSubmission) {
    const week = certificationWeeks.find((item) => item.id === weekId);

    if (!study.canCreateCertification || studyId !== study.id || !week) {
      return;
    }
    const id = `${studyId}-local-${++nextId.current}`;
    const post: StudyCertificationPost = {
      kind: 'certification',
      id,
      studyId,
      weekId,
      weekLabel: week.weekLabel,
      author: { name: '김야뿌', profileImageSrc: getPositionProfileImage('DESIGN') },
      createdAtLabel: '방금 전',
      body: draft.body,
      photos: savePhotos(id, draft),
      likeCount: 0,
      commentCount: 0,
      isMine: true,
      canEdit: study.canEditNewCertification,
      canDelete: study.canDeleteNewCertification,
    };
    setPosts((current) => [post, ...current]);
    complete(
      weekId,
      'registered',
      `${week.isCurrent ? '이번 주' : week.weekLabel} 인증을 업로드했어요`,
    );
  }

  let label;
  let content;
  let panelClassName;

  if (target.kind === 'compose') {
    label = '인증하기';
    content = (
      <StudyCertComposePage
        studyId={target.studyId}
        initialWeekId={target.weekId}
        weeks={certificationWeeks}
        requirements={study.requirements}
        canCreateCertification={study.canCreateCertification}
        onCancel={onCancel ?? (() => changeScreen())}
        onSubmit={register}
      />
    );
  } else if (target.kind === 'edit' && openedPost) {
    label = '활동 인증 수정';
    content = (
      <StudyCertEditPage
        post={openedPost}
        weeks={certificationWeeks}
        requirements={study.requirements}
        onCancel={
          onCancel ??
          (() =>
            changeScreen(
              target.fromDetail ? { kind: 'detail', postId: target.postId } : { kind: 'list' },
            ))
        }
        onSubmit={edit}
      />
    );
  } else if (openedPost) {
    label = '활동 인증 상세';

    // 댓글 입력창이 있는 상세에서는 게시물 영역이 화면 높이와 하단 안전 영역을 맡습니다.
    panelClassName = onCancel ? undefined : styles.panel;
    const detail = (reactions?: React.ReactNode) => (
      <StudyCertDetail
        reactions={reactions}
        post={openedPost}
        onBack={() => changeScreen()}
        onEditPost={openEdit}
        onDeletePost={deletePost}
      />
    );
    content = onCancel ? (
      <ReactionExample
        example="certification"
        key={openedPost.id}
        connected={{
          post: openedPost,
          render: detail,
          feedback: feedback[openedPost.id],
          canLike: study.canLike,
          canComment: study.canComment,
          update(next) {
            setFeedback((current) => ({ ...current, [openedPost.id]: next }));
            setPosts((current) =>
              current.map((post) =>
                post.id === openedPost.id
                  ? { ...post, likeCount: next.likeCount, commentCount: next.comments.length }
                  : post,
              ),
            );
          },
        }}
      />
    ) : (
      detail()
    );
  } else {
    label = '소모임 활동 인증';
    panelClassName = styles.panel;
    content = (
      <StudyActivity
        studyId={study.id}
        weeks={weeks}
        posts={certificationWeeks.flatMap((week) =>
          posts.filter((post) => post.weekId === week.id),
        )}
        canCreateCertification={study.canCreateCertification}
        onCreateCertification={(next) => changeScreen({ kind: 'compose', ...next })}
        onOpenPost={(postId) => changeScreen({ kind: 'detail', postId })}
        onEditPost={openEdit}
        onDeletePost={deletePost}
      />
    );
  }

  return (
    <section
      ref={ref}
      tabIndex={ref ? -1 : undefined}
      aria-label={label}
      className={panelClassName}
    >
      {content}
    </section>
  );
}
