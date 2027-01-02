/** 인증 작성·수정 페이지의 주차 선택과 입력 영역을 배치합니다. */
import { useId, type ReactNode } from 'react';
import { Box, Grid, Select, VStack } from '@seed-design/react';
import {
  IconCheckmarkLine,
  IconChevronDownLine,
  IconChevronLeftLine,
} from '@karrotmarket/react-monochrome-icon';
import { ActionButton, Icon, Text, type ActionButtonProps } from '@yapp-plus/ui';
import * as styles from './study-cert-form.css';

/** 상위에서 지정한 순서로 표시할 인증 가능 주차입니다. */
export type StudyCertWeekOption = { readonly id: string; readonly weekLabel: string };

type Props = {
  title: string;
  weeks: readonly StudyCertWeekOption[];
  weekId: string;
  pending?: boolean;
  onWeekChange: (weekId: string) => void;
  onCancel: () => void;
  onSubmit?: () => void;
  editor: ReactNode;
  children: ReactNode;
};

/** 페이지가 주차와 초안을 소유하고 하단에 등록 확인 또는 수정 완료 동작을 제공합니다. */
export function StudyCertForm({
  title,
  weeks,
  weekId,
  pending = false,
  onWeekChange,
  onCancel,
  onSubmit,
  editor,
  children,
}: Props) {
  const labelId = useId();
  const selected = weeks.find((week) => week.id === weekId);

  return (
    <VStack
      as={onSubmit ? 'form' : 'section'}
      aria-label={onSubmit ? title : '소모임 인증 작성'}
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit?.();
      }}
      bg="bg.layerDefault"
      className={styles.page}
    >
      <Grid as="header" columns="44px 1fr 44px" align="center" className={styles.header}>
        <ActionButton
          type="button"
          variant="ghost"
          size="medium"
          layout="iconOnly"
          aria-label="뒤로가기"
          onClick={onCancel}
        >
          <Icon svg={<IconChevronLeftLine />} />
        </ActionButton>
        <Text as="h2" textStyle="t6Bold">
          {title}
        </Text>
      </Grid>
      <VStack px="x4" py="x4" gap="x7" flexGrow={1} minWidth="0">
        <VStack gap="x2">
          <Text id={labelId} textStyle="t5Bold">
            주차
          </Text>
          <Select.Root
            size="large"
            value={selected ? [selected.id] : []}
            onValueChange={([id]) => {
              if (id && weeks.some((week) => week.id === id)) {
                onWeekChange(id);
              }
            }}
          >
            <Select.Trigger aria-labelledby={labelId} disabled={pending || !weeks.length}>
              <Select.Value />
              <Select.Placeholder>주차를 선택해 주세요</Select.Placeholder>
              <Select.SuffixIcon svg={<IconChevronDownLine />} />
            </Select.Trigger>
            <Select.Positioner>
              <Select.Content>
                <Select.ScrollArea>
                  <Select.Group>
                    {weeks.map(({ id, weekLabel }) => (
                      <Select.Item key={id} value={id} label={weekLabel}>
                        <Select.ItemBody>
                          <Select.ItemLabel />
                        </Select.ItemBody>
                        <Select.ItemIndicator selected={<IconCheckmarkLine aria-hidden="true" />} />
                      </Select.Item>
                    ))}
                  </Select.Group>
                </Select.ScrollArea>
              </Select.Content>
            </Select.Positioner>
          </Select.Root>
        </VStack>
        {editor}
      </VStack>
      <Box as="footer" px="x5" py="x3" className={styles.footer}>
        {children}
      </Box>
    </VStack>
  );
}

/** 등록 확인 트리거와 수정 제출에 같은 크기의 하단 버튼을 사용합니다. */
export function StudyCertSubmitButton(props: ActionButtonProps) {
  return <ActionButton {...props} variant="brandSolid" className={styles.submit} />;
}
