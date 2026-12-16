/** 주차 선택과 인증 초안을 관리하고 공개 확인을 마친 값만 상위로 전달합니다. */
import { useId, useState } from 'react';
import { AlertDialog, Box, Grid, Portal, ResponsivePair, Select, VStack } from '@seed-design/react';
import {
  IconCheckmarkLine,
  IconChevronDownLine,
  IconChevronLeftLine,
} from '@karrotmarket/react-monochrome-icon';
import { ActionButton, Icon, Text } from '@yapp-plus/ui';
import {
  MoimPostEditor,
  validateMoimPostDraft,
  type MoimPostDraft,
  type MoimPostRequirements,
} from '@/features/moim-post-editor';
import * as styles from './study-cert-compose-page.css';

/** 상위에서 지정한 순서로 표시할 인증 가능 주차입니다. */
export type StudyCertWeekOption = { readonly id: string; readonly weekLabel: string };

/** 등록된 사진의 표시와 수명 관리는 제출을 받은 상위 화면이 담당합니다. */
export type StudyCertSubmission = { studyId: string; weekId: string; draft: MoimPostDraft };

/** initialWeekId는 진입한 소모임의 이번 주이며 onCancel은 작성 화면을 종료합니다. */
export type StudyCertComposePageProps = {
  studyId: string;
  weeks: readonly StudyCertWeekOption[];
  initialWeekId: string;
  requirements: MoimPostRequirements;
  canCreateCertification: boolean;
  onSubmit: (submission: StudyCertSubmission) => void;
  onCancel: () => void;
};

/** 확인창 취소 시 선택과 초안을 보존하고 최종 확인에서만 등록을 요청합니다. */
export function StudyCertComposePage({
  studyId,
  weeks,
  initialWeekId,
  requirements,
  canCreateCertification,
  onSubmit,
  onCancel,
}: StudyCertComposePageProps) {
  const labelId = useId();
  const [weekId, setWeekId] = useState(initialWeekId);
  const [draft, setDraft] = useState<MoimPostDraft>({ photos: [], body: '' });
  const [confirming, setConfirming] = useState(false);
  const selected = weeks.find((week) => week.id === weekId);
  const errors = validateMoimPostDraft(draft, requirements);
  const canSubmit = canCreateCertification && !!selected && !errors.photos && !errors.body;

  return (
    <VStack as="section" aria-label="소모임 인증 작성" bg="bg.layerDefault" className={styles.page}>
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
          인증하기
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
                setWeekId(id);
              }
            }}
          >
            <Select.Trigger aria-labelledby={labelId} disabled={!weeks.length}>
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
        <MoimPostEditor
          {...requirements}
          value={draft}
          onChange={setDraft}
          bodyPlaceholder="활동 내용을 입력해 주세요"
        />
      </VStack>
      <AlertDialog.Root open={confirming} onOpenChange={(open) => setConfirming(open && canSubmit)}>
        <Box as="footer" px="x5" py="x3" className={styles.footer}>
          <AlertDialog.Trigger asChild>
            <ActionButton
              type="button"
              variant="brandSolid"
              className={styles.submit}
              disabled={!canSubmit}
              // 터치 시 버튼을 자동 포커스하지 않는 WebKit에서도 확인 취소 후 이 버튼으로 복귀합니다.
              onClick={(event) => event.currentTarget.focus({ preventScroll: true })}
            >
              올리기
            </ActionButton>
          </AlertDialog.Trigger>
        </Box>
        <Portal>
          <AlertDialog.Positioner className={styles.dialog}>
            <AlertDialog.Backdrop />
            <AlertDialog.Content>
              <AlertDialog.Header>
                <AlertDialog.Title>인증 게시물을 올릴까요?</AlertDialog.Title>
                <AlertDialog.Description>YAPP 멤버 모두에게 공개돼요.</AlertDialog.Description>
              </AlertDialog.Header>
              <AlertDialog.Footer>
                <ResponsivePair gap="x2">
                  <AlertDialog.Action asChild>
                    <ActionButton type="button" variant="neutralWeak" size="medium">
                      취소
                    </ActionButton>
                  </AlertDialog.Action>
                  <ActionButton
                    type="button"
                    variant="neutralSolid"
                    size="medium"
                    disabled={!canSubmit || !confirming}
                    onClick={() => {
                      if (!confirming || !canSubmit) {
                        return;
                      }
                      setConfirming(false);
                      onSubmit({ studyId, weekId, draft });
                    }}
                  >
                    올리기
                  </ActionButton>
                </ResponsivePair>
              </AlertDialog.Footer>
            </AlertDialog.Content>
          </AlertDialog.Positioner>
        </Portal>
      </AlertDialog.Root>
    </VStack>
  );
}
