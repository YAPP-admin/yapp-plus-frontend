/** 검수 예시별 목록과 콜백 결과를 조합합니다. 소모임 선택은 상위 탐색에 전달합니다. */
import { useState } from 'react';
import { Box, Tabs, Text, VStack } from '@seed-design/react';
import { MoimListPage, type MoimFilter, type MoimListItem } from '@/pages/moim-list';
import {
  FLASH_EXAMPLES,
  FLASH_MEMBERS,
  PREVIEW_STUDY,
  type MoimPreviewScenario,
} from './moim-preview-scenarios';
import * as styles from './moim-list-preview.css';
import imageUrl from './moim-thumbnail.png';

export function getPreviewItems(
  data: MoimPreviewScenario['data'],
): readonly (MoimListItem & { generation: number; imageUrl: string })[] {
  if (data.kind === 'empty') {
    return [];
  }

  const flash = data.kind === 'flash' ? data : FLASH_EXAMPLES.visitor;

  return [
    {
      id: flash.id,
      title: flash.title,
      type: 'flash',
      generation: 29,
      imageUrl,
      description: '메뉴는 모여서 정해요',
      dateLabel: '12.19 (토)',
      time: flash.time,
      recruitment: flash.recruitment,
      participantCount: FLASH_MEMBERS.length,
      capacity: flash.capacity,
    },
    {
      ...PREVIEW_STUDY,
      type: 'study',
      generation: 28,
      imageUrl,
      description: 'TCA로 사이드 프로젝트 리팩터링',
      dateLabel: '12.23 (수)',
      time: '21:00',
      recruitment: 'open',
      participantCount: 4,
      capacity: 5,
    },
    {
      type: 'flash',
      id: 'running',
      title: '한강 러닝',
      generation: 27,
      imageUrl,
      description: '반포에서 5km 같이 뛰어요',
      dateLabel: '12.20 (일)',
      time: null,
      recruitment: 'open',
      participantCount: 3,
      capacity: 10,
    },
    {
      type: 'study',
      id: 'weekly',
      title: 'PM 주간 회고',
      generation: 29,
      imageUrl,
      description: '매주 일요일 한 주 회고',
      dateLabel: '12.20 (일)',
      time: '21:00',
      recruitment: 'open',
      participantCount: 1,
      capacity: 2,
    },
    {
      type: 'study',
      id: 'papers',
      title: 'AI Native 논문 읽기',
      generation: 28,
      imageUrl,
      description: '매주 LLM 논문 한 편',
      dateLabel: '12.24 (목)',
      time: '20:00',
      recruitment: 'closed',
      participantCount: 5,
      capacity: 5,
    },
    {
      type: 'flash',
      id: 'board-games',
      title: '홍대 보드게임',
      generation: 26,
      imageUrl,
      description: '초보 환영',
      dateLabel: '12.12 (토)',
      time: '14:00',
      recruitment: 'closed',
      participantCount: 6,
      capacity: 6,
    },
  ];
}

/** 상위의 예시 키가 바뀌면 필터와 마지막 선택을 함께 초기화합니다. */
export function MoimListPreview({
  scenario,
  initialFilter = 'all',
  onSelectStudy,
}: {
  scenario: MoimPreviewScenario;
  initialFilter?: MoimFilter;
  onSelectStudy?: (studyId: string) => void;
}) {
  const [filter, setFilter] = useState(initialFilter);
  const [result, setResult] = useState('');

  return (
    <VStack className={styles.preview} bg="bg.layerDefault">
      <Tabs.Root value="moim" size="medium" className={styles.tabs}>
        <header className={styles.header}>
          <Box px="x5" py="x4">
            <Text as="h2" textStyle="t8Bold">
              커뮤니티
            </Text>
          </Box>
          <Tabs.List aria-label="커뮤니티 메뉴">
            <Tabs.Trigger value="dining" disabled className={styles.diningTab}>
              뒤풀이
            </Tabs.Trigger>
            <Tabs.Trigger value="moim">모임</Tabs.Trigger>
            <Tabs.Indicator />
          </Tabs.List>
        </header>
        <Tabs.Content value="dining" />
        <Tabs.Content value="moim" className={styles.panel}>
          <MoimListPage
            items={getPreviewItems(scenario.data)}
            filter={filter}
            onFilterChange={(next) => {
              setFilter(next);
              setResult('');
            }}
            onSelect={({ type, id }) => {
              if (type === 'study' && onSelectStudy) {
                onSelectStudy(id);

                return;
              }
              setResult(`선택한 모임: ${type} · ${id}`);
            }}
            onCreateFlash={() => setResult('번개 만들기 선택')}
          />
        </Tabs.Content>
      </Tabs.Root>
      <Box as="output" aria-label="목록 동작 결과" px="x5" className={styles.feedback}>
        {result}
      </Box>
    </VStack>
  );
}
