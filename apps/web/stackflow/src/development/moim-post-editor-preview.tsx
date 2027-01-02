/** 개발 검수에서 입력 조건을 바꾸며 로컬 초안을 확인합니다. */
import { useState } from 'react';
import { VStack } from '@seed-design/react';
import { ActionButton, RadioGroup, RadioGroupItem, Text } from '@yapp-plus/ui';
import {
  MoimPostEditor,
  validateMoimPostDraft,
  type MoimPostDraft,
  type MoimPostErrors,
} from '../../../src/features/moim-post-editor';

const examples = {
  required: {
    label: '인증 · 사진과 본문 필수',
    minPhotos: 1,
    bodyRequired: true,
    bodyPlaceholder: '활동 내용을 입력해 주세요',
  },
  optional: {
    label: '인증 · 사진과 본문 선택',
    minPhotos: 0,
    bodyRequired: false,
    bodyPlaceholder: '활동 내용을 입력해 주세요',
  },
  flash: {
    label: '번개 기록 · 본문 선택',
    minPhotos: 1,
    bodyRequired: false,
    bodyPlaceholder: '어떤 시간이었는지 자유롭게 남겨 주세요',
  },
} as const;
type Example = keyof typeof examples;

/** 입력 조건은 검수 가정이며 예시 변경 시 초안과 오류를 폐기합니다. */
export function MoimPostEditorPreview() {
  const [example, setExample] = useState<Example>('required');

  return (
    <VStack as="section" aria-label="사진·본문 입력 검수" gap="x4">
      <Text as="h2" textStyle="t5Bold">
        사진·본문 입력 검수
      </Text>
      <RadioGroup
        label="입력 검수 예시"
        value={example}
        onValueChange={(id) => {
          if (id === 'required' || id === 'optional' || id === 'flash') {
            setExample(id);
          }
        }}
      >
        {Object.entries(examples).map(([id, item]) => (
          <RadioGroupItem key={id} value={id} label={item.label} />
        ))}
      </RadioGroup>
      <EditorExample key={example} example={example} />
    </VStack>
  );
}

function EditorExample({ example }: { example: Example }) {
  const [draft, setDraft] = useState<MoimPostDraft>({ photos: [], body: '' });
  const [errors, setErrors] = useState<MoimPostErrors>({});
  const [checked, setChecked] = useState(false);
  const requirements = examples[example];

  return (
    <VStack gap="x4">
      <MoimPostEditor
        {...requirements}
        value={draft}
        errors={errors}
        onChange={(next) => {
          setDraft(next);

          if (checked) {
            setErrors(validateMoimPostDraft(next, requirements));
          }
        }}
      />
      <ActionButton
        type="button"
        variant="neutralWeak"
        onClick={() => {
          setChecked(true);
          setErrors(validateMoimPostDraft(draft, requirements));
        }}
      >
        입력 조건 확인
      </ActionButton>
      {checked && !Object.keys(errors).length && <Text as="p">입력 조건을 충족했어요.</Text>}
    </VStack>
  );
}
