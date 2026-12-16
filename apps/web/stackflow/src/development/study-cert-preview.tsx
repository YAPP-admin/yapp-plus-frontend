/** 소모임 인증 등록과 활동 목록을 개발 화면 안에서만 연결합니다. */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Box, Text } from '@seed-design/react';
import { Snackbar, SnackbarProvider, useSnackbarAdapter } from '@yapp-plus/ui';
import { StudyCertComposePage, type StudyCertSubmission } from '@/pages/study-cert-compose';
import {
  StudyActivity,
  studyActivityPostsFixture,
  studyActivityWeeksFixture,
  type StudyCertificationPost,
} from '@/pages/study-detail';
import { getPositionProfileImage } from '@/shared/lib/position-profile-image';
import { SNACKBAR_REGION_STYLE } from '@/shared/ui/snackbar-region';
import type { MoimPreviewScenario } from './moim-preview-scenarios';

type Props = { study: Extract<MoimPreviewScenario['data'], { kind: 'study' }> };

/** 검수 예시에서 허용한 주차만 지정한 순서로 제공합니다. */
export const certificationWeeks = [
  'week-6',
  'week-5',
  'week-4',
  'week-3',
  'week-2',
  'week-1',
].flatMap((id) => studyActivityWeeksFixture.filter((week) => week.id === id));
const registeredStamp = { id: 'week-6', stamp: 'done' } as const;

/** 검수 예시 초기화 시 완료 알림과 등록 사진을 함께 정리합니다. */
export function StudyCertPreview({ study }: Props) {
  return (
    <SnackbarProvider regionStyle={SNACKBAR_REGION_STYLE}>
      <Box as="section" aria-label="소모임 인증 등록 검수">
        <Box px="x5" py="x3">
          <Text as="h2" textStyle="t5Bold">
            {study.title} · 인증 등록 검수
          </Text>
        </Box>
        <Registration study={study} />
      </Box>
    </SnackbarProvider>
  );
}

function Registration({ study }: Props) {
  const [target, setTarget] = useState<{ studyId: string; weekId: string }>();
  const [posts, setPosts] = useState<readonly StudyCertificationPost[]>(studyActivityPostsFixture);
  const [weeks, setWeeks] = useState(studyActivityWeeksFixture);
  const [openedPost, setOpenedPost] = useState('');
  const snackbar = useSnackbarAdapter();
  const nextId = useRef(0);
  const urls = useRef<string[]>([]);
  const panel = useRef<HTMLElement>(null);
  const previousTarget = useRef(target);

  useEffect(() => {
    const owned = urls.current;
    return () => owned.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  useLayoutEffect(() => {
    if (previousTarget.current === target) {
      return;
    }
    previousTarget.current = target;
    panel.current?.focus({ preventScroll: true });
    panel.current?.scrollIntoView({ block: 'start' });
  }, [target]);

  function changeScreen(next?: typeof target) {
    setOpenedPost('');
    setTarget(next);
  }

  function register({ studyId, weekId, draft }: StudyCertSubmission) {
    const week = certificationWeeks.find((item) => item.id === weekId);
    if (!study.canCreateCertification || studyId !== study.id || !week) {
      return;
    }
    const post: StudyCertificationPost = {
      kind: 'certification',
      id: `${studyId}-local-${++nextId.current}`,
      studyId,
      weekId,
      weekLabel: week.weekLabel,
      author: { name: '김야뿌', profileImageSrc: getPositionProfileImage('DESIGN') },
      createdAtLabel: '방금 전',
      body: draft.body,
      photos: draft.photos.map(({ file }, index) => {
        const src = URL.createObjectURL(file);
        urls.current.push(src);
        return { src, alt: `활동 인증 사진 ${index + 1}` };
      }),
      likeCount: 0,
      commentCount: 0,
      isMine: true,
      canEdit: false,
      canDelete: false,
    };
    setPosts((current) => [post, ...current]);
    if (weekId === registeredStamp.id) {
      setWeeks((current) =>
        current.map((item) => (item.id === weekId ? { ...item, ...registeredStamp } : item)),
      );
    }
    changeScreen();
    const message = `${week.isCurrent ? '이번 주' : week.weekLabel} 인증을 업로드했어요`;
    snackbar.create({
      render: () => <Snackbar message={message} actionLabel="확인" onAction={snackbar.dismiss} />,
    });
  }

  return (
    <section ref={panel} tabIndex={-1} aria-label={target ? '인증하기' : '소모임 활동 인증'}>
      {target ? (
        <StudyCertComposePage
          studyId={target.studyId}
          initialWeekId={target.weekId}
          weeks={certificationWeeks}
          requirements={study.requirements}
          canCreateCertification={study.canCreateCertification}
          onCancel={() => changeScreen()}
          onSubmit={register}
        />
      ) : (
        <StudyActivity
          studyId={study.id}
          weeks={weeks}
          posts={certificationWeeks.flatMap((week) =>
            posts.filter((post) => post.weekId === week.id),
          )}
          canCreateCertification={study.canCreateCertification}
          onCreateCertification={(next) => {
            snackbar.dismiss();
            changeScreen(next);
          }}
          onOpenPost={setOpenedPost}
        />
      )}
      {openedPost && <output>선택한 게시물: {openedPost}</output>}
    </section>
  );
}
