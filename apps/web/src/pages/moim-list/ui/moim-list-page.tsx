/** 모임 목록을 유형으로만 걸러 표시하고 탐색과 생성은 호출자에게 위임합니다. */
import { Box, Chip, FloatingActionButton, HStack, RadioGroup, VStack } from '@seed-design/react';
import { Badge, ResultSection, Text } from '@yapp-plus/ui';
import { createPortal } from 'react-dom';
import { useState, type ReactNode } from 'react';
import { useScreenActiveContext } from '@/shared/lib/screen-activity';
import type { MoimFilter, MoimListItem } from '../model/moim-list';
import * as styles from './moim-list-page.css';

const FILTERS = [
  { type: 'all', label: '전체' },
  { type: 'study', label: '소모임' },
  { type: 'flash', label: '번개' },
] as const;

type MoimListProps = {
  items: readonly MoimListItem[];
  filter: MoimFilter;
  onFilterChange: (type: MoimFilter) => void;
  onSelect: (target: Pick<MoimListItem, 'type' | 'id'>) => void;
  onCreateFlash?: () => void;

  /** 하단 메뉴가 있는 화면에서 버튼 위치를 조정합니다. */
  hasBottomNavigation?: boolean;
  content?: ReactNode;
  footer?: ReactNode;
};

/** 필터는 상위가 제어합니다. 서로 다른 유형의 ID가 같을 수 있어 선택 시 둘 다 전달합니다. */
export function MoimListPage({
  items,
  filter,
  onFilterChange,
  onSelect,
  onCreateFlash,
  hasBottomNavigation = false,
  content,
  footer,
}: MoimListProps) {
  const active = useScreenActiveContext();
  const visibleItems = filter === 'all' ? items : items.filter((item) => item.type === filter);

  return (
    <VStack as="section" aria-label="모임" px="x4" pt="x3" pb="x4" gap="x1" grow>
      <Chip.RadioRoot
        aria-label="모임 유형"
        value={filter}
        onValueChange={(value) => {
          const next = FILTERS.find(({ type }) => type === value);

          if (next && next.type !== filter) {
            onFilterChange(next.type);
          }
        }}
      >
        <HStack gap="x2">
          {FILTERS.map(({ type, label }) => (
            <Chip.RadioItem key={type} value={type} size="medium" variant="solid">
              <Chip.Label>{label}</Chip.Label>
              <RadioGroup.ItemHiddenInput />
            </Chip.RadioItem>
          ))}
        </HStack>
      </Chip.RadioRoot>
      {content}
      {content === undefined && visibleItems.length === 0 && (
        <ResultSection aria-live="polite" size="medium" title="아직 모임이 없어요." />
      )}
      {content === undefined && visibleItems.length > 0 ? (
        <Box pb="80px">
          <ul className={styles.list} aria-label="모임 목록">
            {visibleItems.map((item) => (
              <li key={`${item.type}:${item.id}`}>
                <button
                  type="button"
                  className={styles.card}
                  onClick={() => onSelect({ type: item.type, id: item.id })}
                >
                  <MoimThumbnail key={item.imageUrl} url={item.imageUrl} />
                  <MoimSummary item={item} showType={filter === 'all'} />
                </button>
              </li>
            ))}
          </ul>
          {footer}
        </Box>
      ) : (
        footer
      )}
      {filter === 'flash' &&
        onCreateFlash &&
        active &&
        createPortal(
          <FloatingActionButton.Root
            type="button"
            className={[
              styles.createButton,
              hasBottomNavigation && styles.createButtonWithNavigation,
            ]
              .filter(Boolean)
              .join(' ')}
            aria-label="번개 만들기"
            onClick={() => onCreateFlash()}
          >
            <span aria-hidden="true" className={styles.plus} />
            <FloatingActionButton.Label>만들기</FloatingActionButton.Label>
          </FloatingActionButton.Root>,
          document.body,
        )}
    </VStack>
  );
}

function MoimThumbnail({ url }: { url?: string }) {
  const [failed, setFailed] = useState(false);

  return url && !failed ? (
    <img
      className={styles.thumbnail}
      src={url}
      width="72"
      height="72"
      alt=""
      onError={() => setFailed(true)}
    />
  ) : (
    <Box as="span" className={styles.thumbnail} aria-hidden="true" />
  );
}

function MoimSummary({ item, showType }: { item: MoimListItem; showType: boolean }) {
  const isStudy = item.type === 'study';
  const isOpen = item.recruitment === 'open';

  return (
    <VStack as="span" gap="x1" className={styles.summary}>
      <HStack as="span" gap="x1_5" align="center" wrap="wrap">
        {showType && (
          <Badge variant="weak" tone={isStudy ? 'informative' : 'warning'}>
            {isStudy ? '소모임' : '번개'}
          </Badge>
        )}
        <Badge variant="weak" tone={isOpen ? 'positive' : 'neutral'}>
          {isOpen ? '모집 중' : '마감'}
        </Badge>
        {item.generation !== undefined && (
          <Text textStyle="t2Medium" color="fg.neutralMuted">
            {item.generation}기
          </Text>
        )}
      </HStack>
      <Text textStyle="t5Bold" color="fg.neutral">
        {item.title}
      </Text>
      <Text textStyle="t3Medium" color="fg.neutralMuted" className={styles.description}>
        {item.description}
      </Text>
      <HStack as="span" gap="x1_5" justify="space-between" wrap="wrap">
        <Text textStyle="t2Medium" color="fg.neutralSubtle">
          {item.dateLabel} {item.time ?? '시간 추후 협의'}
        </Text>
        <Text textStyle="t2Medium" color="fg.neutralSubtle" className={styles.count}>
          {item.participantCount}
          {item.capacity !== null && ` / ${item.capacity}`}명
        </Text>
      </HStack>
    </VStack>
  );
}
