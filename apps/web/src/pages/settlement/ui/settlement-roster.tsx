/** 검색·필터는 받은 후보 목록 안에서 처리하고 선택 초안은 상위 폼이 소유합니다. */
import { POSITION_LABELS } from '@/shared/lib/position-label';
import { HStack, VStack, Checkbox, Chip, Select } from '@seed-design/react';
import '@seed-design/css/recipes/chip.css';
import '@seed-design/css/recipes/select.css';
import '@seed-design/css/recipes/select-trigger.css';
import '@seed-design/css/recipes/select-item.css';
import {
  IconCheckmarkLine,
  IconChevronDownLine,
  IconMagnifyingglassLine,
} from '@karrotmarket/react-monochrome-icon';
import { ActionButton, Badge, Text, TextField, TextFieldInput } from '@yapp-plus/ui';
import type { SettlementCandidate } from '../model/settlement-candidates';
import type { UserGenerationListItemResponse } from '@yapp-plus/api/generated';
import * as styles from './settlement-roster.css';

const FILTERS = ['전체', '선택', '미선택'] as const;

/** 명단을 벗어나도 상위 폼이 검색과 선택 상태 필터를 보존합니다. */
export type RosterFilter = { search: string; filter: (typeof FILTERS)[number] };

/** 본인은 고정 포함하며 selectedIds에는 본인 외 후보 ID만 보관합니다. 검색은 선택을 초기화하지 않습니다. */
export function SettlementRoster({
  candidates,
  self,
  selectedIds,
  onSelectionChange,
  generationFilter,
  rosterFilter,
  onRosterFilterChange,
}: {
  candidates: readonly SettlementCandidate[];
  self: { name: string; position: SettlementCandidate['position'] };
  selectedIds: readonly number[];
  onSelectionChange: (ids: number[]) => void;
  rosterFilter: RosterFilter;
  onRosterFilterChange: (filter: RosterFilter) => void;
  generationFilter?: {
    generations: UserGenerationListItemResponse[];
    selectedId: number | null;
    onChange: (id: number) => void;
  };
}) {
  const { search, filter } = rosterFilter;

  // 검색과 무관한 전체 명단 기준으로 집계하고, 고정 포함된 본인을 한 명 더합니다.
  const others = candidates.filter((candidate) => !candidate.isMe);
  const selectedCount = new Set(selectedIds).size + 1;
  const totalCount =
    new Set([...others.map((candidate) => candidate.userId), ...selectedIds]).size + 1;
  const counts = {
    전체: totalCount,
    선택: selectedCount,
    미선택: totalCount - selectedCount,
  };

  // 검색·선택 필터는 보이는 행만 바꿉니다. 선택된 후보 ID는 그대로 유지합니다.
  const searchTerm = search.trim();
  const matchesFilter = (name: string, selected: boolean) => {
    if (!name.includes(searchTerm)) {
      return false;
    }

    if (filter === '선택') {
      return selected;
    }

    if (filter === '미선택') {
      return !selected;
    }

    return true;
  };
  const visibleCandidates = others.filter(
    (candidate) =>
      (generationFilter === undefined ||
        (generationFilter.selectedId !== null &&
          candidate.generationIds?.includes(generationFilter.selectedId))) &&
      matchesFilter(candidate.name, selectedIds.includes(candidate.userId)),
  );
  const showSelf = matchesFilter(self.name, true);

  function handleSelectionChange(userId: number, checked: boolean) {
    const nextIds = checked
      ? [...new Set([...selectedIds, userId])]
      : selectedIds.filter((id) => id !== userId);

    onSelectionChange(nextIds);
  }

  return (
    <VStack className={styles.body}>
      <Text as="h2" textStyle="t5Bold">
        정산할 사람
      </Text>
      <Text as="p" textStyle="t4Regular" color="fg.neutralMuted">
        정산을 요청할 야뿌를 검색 후 선택해주세요
      </Text>

      <HStack className={styles.selectedMembers} aria-label="선택한 정산 대상">
        <VStack align="center" gap="x1" className={styles.selectedMember}>
          <img
            src="/images/my/user-profile.svg"
            alt=""
            width={42}
            height={42}
            className={styles.avatar}
          />
          <Text textStyle="t3Regular">나</Text>
        </VStack>
        {others
          .filter((candidate) => selectedIds.includes(candidate.userId))
          .map((candidate) => (
            <VStack
              key={candidate.userId}
              align="center"
              gap="x1"
              className={styles.selectedMember}
            >
              <button
                type="button"
                className={styles.selectedRemove}
                aria-label={`${candidate.name} 선택 해제`}
                onClick={() => handleSelectionChange(candidate.userId, false)}
              >
                <img
                  src="/images/my/user-profile.svg"
                  alt=""
                  width={42}
                  height={42}
                  className={styles.avatar}
                />
                <span className={styles.removeMark} aria-hidden="true">
                  ×
                </span>
              </button>
              <Text textStyle="t3Regular">{candidate.name}</Text>
            </VStack>
          ))}
      </HStack>

      <TextField
        value={search}
        onValueChange={({ value }) => onRosterFilterChange({ ...rosterFilter, search: value })}
        prefixIcon={<IconMagnifyingglassLine />}
      >
        <TextFieldInput
          type="search"
          aria-label="이름으로 검색해서 추가"
          placeholder="이름으로 검색해서 추가"
        />
      </TextField>

      {generationFilter && (
        <Select.Root
          value={generationFilter.selectedId === null ? [] : [String(generationFilter.selectedId)]}
          onValueChange={(values) => {
            const generation = generationFilter.generations.find(
              (item) => String(item.generationId) === values[0],
            );

            if (generation) {
              generationFilter.onChange(generation.generationId);
            }
          }}
        >
          <Select.Trigger
            asChild
            aria-label="기수"
            className={styles.generationSelect}
            disabled={generationFilter.generations.length === 0}
          >
            <Chip.Button size="medium" variant="outlineWeak" type="button">
              <Chip.Label>
                {generationFilter.selectedId === null
                  ? '등록된 기수가 없어요'
                  : `${generationFilter.generations.find((item) => item.generationId === generationFilter.selectedId)?.generationNumber}기`}
              </Chip.Label>
              <Chip.SuffixIcon>
                <IconChevronDownLine aria-hidden="true" />
              </Chip.SuffixIcon>
            </Chip.Button>
          </Select.Trigger>
          <Select.Positioner>
            <Select.Content className={styles.generationMenu}>
              <Select.ScrollArea>
                <Select.Group>
                  {generationFilter.generations.map((generation) => (
                    <Select.Item
                      key={generation.generationId}
                      value={String(generation.generationId)}
                      label={`${generation.generationNumber}기`}
                    >
                      <Select.ItemBody>
                        <Select.ItemLabel />
                      </Select.ItemBody>
                      <Select.ItemIndicator
                        selected={<IconCheckmarkLine width={14} height={14} aria-hidden="true" />}
                      />
                    </Select.Item>
                  ))}
                </Select.Group>
              </Select.ScrollArea>
            </Select.Content>
          </Select.Positioner>
          <Select.HiddenSelect />
        </Select.Root>
      )}

      <HStack className={styles.filters} aria-label="명단 필터">
        {FILTERS.map((value) => (
          <ActionButton
            variant={filter === value ? 'neutralSolid' : 'neutralWeak'}
            key={value}
            type="button"
            className={styles.filter}
            size="medium"
            fontWeight="regular"
            aria-pressed={filter === value}
            onClick={() => onRosterFilterChange({ ...rosterFilter, filter: value })}
          >
            {value} {counts[value]}
          </ActionButton>
        ))}
      </HStack>

      <VStack className={styles.rows}>
        {showSelf && (
          <RosterRow name={self.name} position={self.position} teamName={null} checked disabled />
        )}

        {visibleCandidates.map((candidate) => (
          <RosterRow
            key={candidate.userId}
            name={candidate.name}
            position={candidate.position}
            teamName={candidate.teamName}
            checked={selectedIds.includes(candidate.userId)}
            onCheckedChange={(checked) => handleSelectionChange(candidate.userId, checked)}
          />
        ))}

        {!showSelf && visibleCandidates.length === 0 && (
          <output>
            <Text textStyle="t4Regular" color="fg.neutralSubtle">
              조건에 맞는 회원이 없어요.
            </Text>
          </output>
        )}
      </VStack>
    </VStack>
  );
}

function RosterRow({
  name,
  position,
  teamName,
  checked,
  disabled,
  onCheckedChange,
}: {
  name: string;
  position: SettlementCandidate['position'];
  teamName: string | null;
  checked: boolean;
  disabled?: boolean;
  onCheckedChange?: (checked: boolean) => void;
}) {
  return (
    <Checkbox.Root
      tone="neutral"
      checked={checked}
      disabled={disabled}
      onCheckedChange={onCheckedChange}
      className={styles.row}
    >
      <Checkbox.HiddenInput aria-label={disabled ? `${name} (나, 필수 포함)` : name} />
      <Checkbox.Control>
        <Checkbox.Indicator checked={<IconCheckmarkLine width={16} height={16} />} />
      </Checkbox.Control>
      <img
        src="/images/my/user-profile.svg"
        alt=""
        width={42}
        height={42}
        className={styles.avatar}
      />
      <VStack className={styles.member}>
        <Checkbox.Label>
          <Text textStyle="t4Bold">{name}</Text>
        </Checkbox.Label>
        <Text textStyle="t3Medium" color="fg.neutralSubtle">
          {[teamName, position && POSITION_LABELS[position]].filter(Boolean).join(' | ')}
        </Text>
      </VStack>
      {disabled && (
        <Badge tone="neutral" variant="weak">
          나
        </Badge>
      )}
    </Checkbox.Root>
  );
}
