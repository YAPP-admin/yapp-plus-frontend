/** DEV Activity가 가상 입력을 공급합니다. 제품 페이지는 이 모듈에 의존하지 않습니다. */
import { useFlow } from '@stackflow/react';
import { useStudySession } from './study-navigation';
import { Fragment, useState, type ReactNode } from 'react';
import { Box, Text, VStack } from '@seed-design/react';
import { ActivityLink } from '@/app/navigation/activity-link';
import { PageShell } from '@/app/layouts/page-shell';
import { link } from '@/shared/ui/page-links.css';
import { ActivityScreen } from '../activities/activity-screen';
import { MoimListPreview } from './moim-list-preview';
import { FlashDetailPreview } from './flash-detail-preview';
import { StudyCertPreview } from './study-cert-preview';
import { MoimPreviewPanel } from './moim-preview-panel';
import { MoimPostEditorPreview } from './moim-post-editor-preview';
import { MoimPostReactionsPreview } from './moim-post-reactions-preview';
import {
  DEFAULT_MOIM_SCENARIO,
  getFlashParticipation,
  MOIM_PREVIEW_SCENARIOS,
  type FlashData,
  type MoimPreviewScenario,
} from './moim-preview-scenarios';

const formatActionAvailability = (allowed: boolean) => (allowed ? '가능' : '불가');
const renderDefaultMoimPreview = (scenario: MoimPreviewScenario) => (
  <>
    <MoimListPreview scenario={scenario} />
    {renderScenarioSummary(scenario)}
    {scenario.data.kind === 'study' && <StudyCertPreview study={scenario.data} />}
  </>
);

/** 직접 진입의 부모는 route가 복원하며 일반 링크로 개발 목록에 복귀할 수 있습니다. */
export function MoimPreview() {
  const flow = useFlow();
  const session = useStudySession();

  return (
    <ActivityScreen title="모임 개발 검수">
      <PageShell header={null} plain>
        <VStack gap="x4" py="x6" width="full" minWidth="0">
          <MoimPreviewContent
            onScenario={session.reset}
            renderPreview={(scenario) => (
              <>
                <MoimListPreview
                  scenario={scenario}
                  onSelectStudy={(studyId) => flow.push('StudyDetailPreview', { studyId })}
                />
                {renderScenarioSummary(scenario)}
              </>
            )}
          />
          {import.meta.env.DEV && (
            <Box px="x5">
              <ActivityLink className={link} activityName="DevRoutes" activityParams={{}}>
                개발용 화면 목록으로
              </ActivityLink>
            </Box>
          )}
        </VStack>
      </PageShell>
    </ActivityScreen>
  );
}

/** 하위 검수 UI는 예시를 props로 받습니다. 전환·초기화 시 하위 로컬 상태를 모두 폐기합니다. */
export function MoimPreviewContent({
  onScenario,
  renderPreview = renderDefaultMoimPreview,
}: {
  onScenario?: (scenario: MoimPreviewScenario) => void;
  renderPreview?: (scenario: MoimPreviewScenario) => ReactNode;
}) {
  const [scenario, setScenario] = useState<MoimPreviewScenario>(DEFAULT_MOIM_SCENARIO);
  const [revision, setRevision] = useState(0);

  return (
    <VStack as="main" gap="x6" width="full">
      <VStack gap="x2" px="x5">
        <Text as="h1" textStyle="t7Bold">
          모임 개발 검수
        </Text>
        <Text as="p" textStyle="t4Regular" color="fg.neutralMuted">
          개발용 가상 데이터입니다. 새로고침하면 기본 예시로 돌아갑니다.
        </Text>
      </VStack>
      <Box px="x5">
        <MoimPreviewPanel
          scenarios={MOIM_PREVIEW_SCENARIOS}
          selectedId={scenario.id}
          onSelectScenario={(id) => {
            const next = MOIM_PREVIEW_SCENARIOS.find((item) => item.id === id);

            if (next && next.id !== scenario.id) {
              setScenario(next);
              onScenario?.(next);
            }
          }}
          onReset={() => {
            const initial = MOIM_PREVIEW_SCENARIOS.find((item) => item.id === scenario.id);

            if (!initial) {
              return;
            }
            setRevision((value) => value + 1);
            setScenario(initial);
            onScenario?.(initial);
          }}
        />
      </Box>
      <VStack px="x5" as="section" gap="x2" aria-label="현재 검수 조건">
        <Text as="h2" textStyle="t5Bold">
          {scenario.label}
        </Text>
        <Text as="p" textStyle="t4Regular">
          검수 가정: {scenario.description}
        </Text>
        <Text as="p" textStyle="t3Regular" color="fg.neutralMuted">
          기준 시각: {scenario.referenceTime} ({scenario.timeZone})
        </Text>
      </VStack>
      <Fragment key={`${scenario.id}:${revision}`}>
        {renderPreview(scenario)}
        {scenario.data.kind === 'flash' && (
          <FlashDetailPreview
            data={scenario.data}
            onChange={(data) => setScenario({ ...scenario, data })}
          />
        )}
        <Box px="x5">
          <MoimPostEditorPreview />
        </Box>
        <MoimPostReactionsPreview />
      </Fragment>
    </VStack>
  );
}

function renderScenarioSummary({ data, viewerId }: MoimPreviewScenario) {
  return (
    <VStack as="section" px="x5" gap="x2" aria-label="검수 데이터">
      <Text as="h2" textStyle="t5Bold">
        현재 데이터와 행동
      </Text>
      <Text as="p">가상 회원: {viewerId}</Text>
      {data.kind === 'empty' ? (
        <Text as="p">검수할 모임이 없습니다.</Text>
      ) : (
        <>
          <Text as="p">
            {data.title} · {data.id}
          </Text>
          {data.kind === 'study' ? (
            <>
              <Text as="p">역할: 소모임 참여자</Text>
              <Text as="p">인증 작성: {formatActionAvailability(data.canCreateCertification)}</Text>
            </>
          ) : (
            <FlashSummary data={data} />
          )}
        </>
      )}
    </VStack>
  );
}

function FlashSummary({ data }: { data: FlashData }) {
  const { isHost, isParticipating, canJoin, canCancelParticipation } = getFlashParticipation(data);
  const memberRole = isParticipating ? '참여자' : '비참여자';

  return (
    <>
      <Text as="p">역할: {isHost ? '방장 (참여자)' : memberRole}</Text>
      <Text as="p">모집: {data.recruitment === 'open' ? '모집 중' : '마감'}</Text>
      <Text as="p">참여: {formatActionAvailability(canJoin)}</Text>
      <Text as="p">참여 취소: {formatActionAvailability(canCancelParticipation)}</Text>
      <Text as="p">수동 마감: {formatActionAvailability(data.canCloseRecruitment)}</Text>
    </>
  );
}
