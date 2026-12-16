/** DEV 전용 모임 탐색에서만 인증 결과와 검수 조건을 공유합니다. */
import {
  createContext,
  useContext,
  useEffectEvent,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { useActivity, useActivityParams, useFlow, useStack, useStepFlow } from '@stackflow/react';
import { SnackbarProvider, useSnackbarAdapter } from '@yapp-plus/ui';
import { SNACKBAR_REGION_STYLE } from '@/shared/ui/snackbar-region';
import { NotFoundPage } from '@/pages/not-found';
import { StudyDetailPage, studyDetailFixture } from '@/pages/study-detail';
import { ActivityLink } from '@/app/navigation/activity-link';
import { TabLink } from '@/app/navigation/tab-link';
import { ActivityScreen } from '../activities/activity-screen';
import { commentSnackbarRegionStyle } from './moim-post-reactions-preview';
import { getPreviewItems } from './moim-list-preview';
import { DEFAULT_MOIM_SCENARIO, type MoimPreviewScenario } from './moim-preview-scenarios';
import { CertScreen, certificationWeeks, useCertData, type Screen } from './study-cert-preview';

function useSession() {
  const data = useCertData();
  const [scenario, setScenario] = useState<MoimPreviewScenario>(DEFAULT_MOIM_SCENARIO);
  function reset(next: MoimPreviewScenario) {
    setScenario(next);
    data.clear();
  }
  return { scenario, reset, data };
}
const Session = createContext<ReturnType<typeof useSession> | null>(null);
export function useStudySession() {
  const session = useContext(Session);
  if (!session) {
    throw new Error('모임 검수 상태가 없습니다.');
  }
  return session;
}
export function StudyProvider({ children }: { children: ReactNode }) {
  const panelSession = useSession();
  const communitySession = useSession();
  const { activities } = useStack();
  const current = activities.filter((a) => !a.transitionState.startsWith('exit')).at(-1);
  const isPanel =
    activities.some((a) => a.name === 'MoimPreview' && !a.transitionState.startsWith('exit')) &&
    current?.params.source !== 'community';
  const session = isPanel ? panelSession : communitySession;
  const detail = activities.some((a) => a.isTop && a.name === 'StudyCertDetailPreview');
  const active = activities.some(
    (a) => a.name === 'MoimPreview' && !a.transitionState.startsWith('exit'),
  );
  const communityActive = activities.some(
    (a) => a.name === 'Tabs' && !a.transitionState.startsWith('exit'),
  );
  const clear = useEffectEvent(() => panelSession.reset(DEFAULT_MOIM_SCENARIO));
  const clearCommunity = useEffectEvent(() => communitySession.reset(DEFAULT_MOIM_SCENARIO));
  useEffect(() => {
    if (!active) {
      clear();
    }
  }, [active]);
  useEffect(() => {
    if (!communityActive) {
      clearCommunity();
    }
  }, [communityActive]);
  return (
    <Session value={session}>
      <SnackbarProvider regionStyle={detail ? commentSnackbarRegionStyle : SNACKBAR_REGION_STYLE}>
        {children}
      </SnackbarProvider>
    </Session>
  );
}
function Missing({ source }: { source?: 'community' }) {
  return (
    <ActivityScreen title="페이지를 찾을 수 없어요">
      {source === 'community' ? (
        <TabLink tab="community" params={{ communityTab: 'moim' }}>
          모임 목록으로
        </TabLink>
      ) : (
        <ActivityLink activityName="MoimPreview" activityParams={{}}>
          모임 목록으로
        </ActivityLink>
      )}
      <NotFoundPage />
    </ActivityScreen>
  );
}
export function StudyDetailPreview() {
  const { studyId, tab: initialTab, source } = useActivityParams<'StudyDetailPreview'>();
  const { scenario } = useStudySession();
  const flow = useFlow();
  const activity = useActivity();
  const steps = useStepFlow('StudyDetailPreview');
  const selected = activity.steps.at(-1)?.params.tab ?? initialTab;
  const item = getPreviewItems(scenario.data).find(
    (row) => row.type === 'study' && row.id === studyId,
  );
  if (!item) {
    return <Missing source={source === 'community' ? source : undefined} />;
  }
  const participants = [
    ...studyDetailFixture.participants,
    {
      id: 'extra',
      name: '김야뿌',
      position: 'DESIGN' as const,
      generation: item.generation,
      isLeader: false,
    },
  ].slice(0, item.participantCount);
  const study = {
    ...studyDetailFixture,
    id: studyId,
    title: item.title,
    description: item.description,
    recruitment: item.recruitment,
    participants,
  };
  return (
    <ActivityScreen title={study.title}>
      <StudyDetailPage
        study={study}
        selectedTab={selected === 'activity' ? 'activity' : 'participants'}
        onBack={() => flow.pop()}
        onTabChange={(tab) =>
          steps.replaceStep(
            { studyId, tab, ...(source === 'community' ? { source } : {}) },
            { targetActivityId: activity.id },
          )
        }
        activityContent={<Connected studyId={studyId} source={source} target={{ kind: 'list' }} />}
      />
    </ActivityScreen>
  );
}
export function StudyCertComposePreview() {
  const { studyId, weekId = 'week-6', source } = useActivityParams<'StudyCertComposePreview'>();
  return (
    <Connected studyId={studyId} source={source} target={{ kind: 'compose', studyId, weekId }} />
  );
}
export function StudyCertDetailPreview() {
  const { studyId, postId, source } = useActivityParams<'StudyCertDetailPreview'>();
  return <Connected studyId={studyId} source={source} target={{ kind: 'detail', postId }} />;
}
export function StudyCertEditPreview() {
  const { studyId, postId, source } = useActivityParams<'StudyCertEditPreview'>();
  const parent = useStack()
    .activities.filter((a) => !a.transitionState.startsWith('exit'))
    .at(-2);
  return (
    <Connected
      studyId={studyId}
      source={source}
      target={{ kind: 'edit', postId, fromDetail: parent?.name === 'StudyCertDetailPreview' }}
    />
  );
}
function Connected({
  studyId,
  target,
  source,
}: {
  studyId: string;
  target: Screen;
  source?: 'community';
}) {
  const { scenario, data } = useStudySession();
  const snackbar = useSnackbarAdapter();
  const flow = useFlow();
  const main = scenario.data.kind === 'study' && scenario.data.id === studyId;
  const study =
    main && scenario.data.kind === 'study'
      ? scenario.data
      : {
          ...DEFAULT_MOIM_SCENARIO.data,
          id: studyId,
          canCreateCertification: false,
          canLike: false,
          canComment: false,
        };
  const post =
    'postId' in target
      ? data.posts.find((p) => p.studyId === studyId && p.id === target.postId)
      : undefined;
  if (
    (target.kind !== 'list' && (!main || ('postId' in target && !post))) ||
    (target.kind === 'edit' && (!post?.isMine || !post.canEdit)) ||
    (target.kind === 'compose' &&
      (!study.canCreateCertification || !certificationWeeks.some((w) => w.id === target.weekId)))
  ) {
    return <Missing source={source === 'community' ? source : undefined} />;
  }
  function navigate(next: Screen) {
    if (next.kind === 'compose') {
      flow.push('StudyCertComposePreview', {
        studyId,
        weekId: next.weekId,
        ...(source === 'community' ? { source } : {}),
      });
    } else if (next.kind === 'edit') {
      flow.push('StudyCertEditPreview', {
        studyId,
        postId: next.postId,
        ...(source === 'community' ? { source } : {}),
      });
    } else if (next.kind === 'detail') {
      const params = {
        studyId,
        postId: next.postId,
        ...(source === 'community' ? { source } : {}),
      };
      if (target.kind !== 'edit') {
        flow.push('StudyCertDetailPreview', params);
      } else if (target.fromDetail) {
        flow.pop();
      } else {
        flow.replace('StudyCertDetailPreview', params);
      }
    } else if (target.kind !== 'list') {
      flow.pop();
    }
  }
  const content = (
    <CertScreen
      study={study}
      data={main ? data : { ...data, posts: [], weeks: [] }}
      target={target}
      setTarget={navigate}
      onCancel={() => flow.pop()}
      noticeAdapter={snackbar}
    />
  );
  return target.kind === 'list' ? (
    content
  ) : (
    <ActivityScreen
      title={{ edit: '인증 수정', compose: '인증하기', detail: '활동 인증' }[target.kind]}
    >
      {content}
    </ActivityScreen>
  );
}
