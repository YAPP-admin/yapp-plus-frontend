/** 소모임 만들기의 대표 이미지, 여러 개 고르기, 회원 검색 입력입니다. */
import { useState } from 'react';
import { AttachmentInput, Field, Select, type AttachmentInputFileEntry } from '@seed-design/react';
import { TextField, TextFieldInput } from '@yapp-plus/ui';
import { Check, ChevronDown, ImagePlus, X } from 'lucide-react';
import { EXAMPLE_MEMBERS } from '../model/gathering-form';
import * as styles from './gathering-create-dialog.css';

/** 고른 이미지는 화면에서만 미리 보여 주고 업로드하지 않습니다. */
export function GatheringImageField() {
  const [entries, setEntries] = useState<AttachmentInputFileEntry[]>([]);
  const [isRejected, setIsRejected] = useState(false);

  return (
    <Field.Root invalid={isRejected}>
      <Field.Header>
        <Field.Label>대표 이미지</Field.Label>
      </Field.Header>
      <AttachmentInput.Root
        accept={['image/jpeg', 'image/png', 'image/webp']}
        maxFiles={1}
        maxFileSize={10 * 1024 * 1024}
        acceptedFileEntries={entries}
        onAcceptedFileEntriesChange={(next) => {
          setEntries(next);
          setIsRejected(false);
        }}
        onFileReject={() => setIsRejected(true)}
      >
        <AttachmentInput.HiddenInput />
        <AttachmentInput.Container>
          <AttachmentInput.Trigger aria-label="대표 이미지 추가">
            <ImagePlus size={24} aria-hidden="true" />
            <AttachmentInput.TriggerItemCount />
          </AttachmentInput.Trigger>
          <AttachmentInput.ItemGroup aria-label="고른 대표 이미지">
            {entries.map((entry) => (
              <li key={entry.id}>
                <AttachmentInput.Item fileEntry={entry} asChild>
                  <div>
                    <AttachmentInput.ItemImage />
                    <AttachmentInput.ItemRemoveButton aria-label={`${entry.file.name} 제거`}>
                      <X size={16} aria-hidden="true" />
                    </AttachmentInput.ItemRemoveButton>
                  </div>
                </AttachmentInput.Item>
              </li>
            ))}
          </AttachmentInput.ItemGroup>
        </AttachmentInput.Container>
      </AttachmentInput.Root>
      {isRejected && (
        <Field.ErrorMessage role="alert">
          10MB 이하의 JPG·PNG·WebP 이미지 한 장만 고를 수 있어요.
        </Field.ErrorMessage>
      )}
    </Field.Root>
  );
}

/** 참여 대상의 기수와 회원 분류를 여러 개 고릅니다. */
export function GatheringMultiSelect({
  label,
  values,
  options,
  error,
  onChange,
}: {
  label: string;
  values: string[];
  options: readonly { value: string; label: string }[];
  error?: string;
  onChange: (values: string[]) => void;
}) {
  return (
    <Field.Root invalid={error !== undefined}>
      <Field.Header>
        <Field.Label>{label}</Field.Label>
      </Field.Header>
      <Select.Root multiple value={values} onValueChange={onChange}>
        <Select.Trigger>
          <Select.Value />
          <Select.Placeholder>{label} 선택</Select.Placeholder>
          <Select.SuffixIcon svg={<ChevronDown aria-hidden="true" size={18} />} />
        </Select.Trigger>
        <Select.Positioner>
          <Select.Content>
            <Select.ScrollArea>
              <Select.Group>
                {options.map((option) => (
                  <Select.Item key={option.value} value={option.value} label={option.label}>
                    <Select.ItemBody>
                      <Select.ItemLabel />
                    </Select.ItemBody>
                    <Select.ItemIndicator selected={<Check aria-hidden="true" size={16} />} />
                  </Select.Item>
                ))}
              </Select.Group>
            </Select.ScrollArea>
          </Select.Content>
        </Select.Positioner>
        <Select.HiddenSelect />
      </Select.Root>
      {error && <Field.ErrorMessage role="alert">{error}</Field.ErrorMessage>}
    </Field.Root>
  );
}

/**
 * 이름으로 찾은 회원을 추가하고 고른 회원을 칩으로 보여 줍니다. excludedIds는 다른 역할로 이미
 * 고른 회원이며 검색 결과에서 뺍니다.
 */
export function GatheringMemberField({
  label,
  indicator,
  placeholder,
  description,
  selectedIds,
  excludedIds,
  error,
  onAdd,
  onRemove,
}: {
  label: string;
  indicator?: string;
  placeholder: string;
  description?: string;
  selectedIds: readonly number[];
  excludedIds: readonly number[];
  error?: string;
  onAdd: (id: number) => void;
  onRemove: (id: number) => void;
}) {
  const [query, setQuery] = useState('');
  const name = query.trim();
  const results = EXAMPLE_MEMBERS.filter(
    (member) =>
      member.name.includes(name) &&
      !selectedIds.includes(member.id) &&
      !excludedIds.includes(member.id),
  );

  return (
    <div className={styles.memberField}>
      <TextField
        label={label}
        indicator={indicator}
        required
        showRequiredIndicator
        description={description}
        invalid={error !== undefined}
        errorMessage={error}
        value={query}
        onValueChange={({ value }) => setQuery(value)}
      >
        <TextFieldInput
          type="search"
          autoComplete="off"
          placeholder={placeholder}
          onKeyDown={(event) => {
            // 검색 중 Enter로 소모임 저장이 실행되지 않게 합니다.
            if (event.key === 'Enter') {
              event.preventDefault();
            }
          }}
        />
      </TextField>
      {name !== '' && results.length === 0 && (
        <output className={styles.help}>검색 결과가 없어요.</output>
      )}
      {name !== '' && results.length > 0 && (
        <ul className={styles.results} aria-label={`${label} 검색 결과`}>
          {results.map((member) => (
            <li key={member.id}>
              <button
                type="button"
                className={styles.result}
                onClick={() => {
                  onAdd(member.id);
                  setQuery('');
                }}
              >
                {member.name} <span className={styles.help}>{member.position}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {selectedIds.length > 0 && (
        <ul className={styles.chips} aria-label={`고른 ${label}`}>
          {EXAMPLE_MEMBERS.filter(({ id }) => selectedIds.includes(id)).map((member) => (
            <li key={member.id} className={styles.chip}>
              {member.name} {member.position}
              <button
                type="button"
                className={styles.chipRemove}
                aria-label={`${member.name} 제거`}
                onClick={() => onRemove(member.id)}
              >
                <X size={14} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
