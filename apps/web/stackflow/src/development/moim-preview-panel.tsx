/** 검수 선택 컨트롤은 제품 UI와 분리하고 선택·초기화 의도만 상위에 전달합니다. */
import { VStack } from '@seed-design/react';
import { ActionButton, RadioGroup, RadioGroupItem } from '@yapp-plus/ui';

/** 목록에 있는 ID만 전달하며 선택값과 초기화 수명은 호출자가 소유합니다. */
export function MoimPreviewPanel({
  scenarios,
  selectedId,
  onSelectScenario,
  onReset,
}: {
  scenarios: readonly { readonly id: string; readonly label: string }[];
  selectedId: string;
  onSelectScenario: (id: string) => void;
  onReset: () => void;
}) {
  return (
    <VStack gap="x4" as="section" aria-label="모임 검수 설정">
      <RadioGroup
        label="검수 예시"
        description="예시를 바꾸거나 초기화하면 검수 중인 변경과 초안이 사라집니다."
        value={selectedId}
        onValueChange={(id) => {
          if (id !== selectedId && scenarios.some((scenario) => scenario.id === id)) {
            onSelectScenario(id);
          }
        }}
      >
        {scenarios.map(({ id, label }) => (
          <RadioGroupItem key={id} value={id} label={label} size="large" tone="neutral" />
        ))}
      </RadioGroup>
      <ActionButton type="button" variant="neutralWeak" onClick={onReset}>
        현재 예시 초기화
      </ActionButton>
    </VStack>
  );
}
