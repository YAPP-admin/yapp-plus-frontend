/** 소모임 만들기의 대표 이미지, 여러 개 고르기, 회원 검색 입력입니다. */
import { useState } from 'react';
import { AttachmentInput, Field, Select, type AttachmentInputFileEntry } from '@seed-design/react';
import { ActionButton, TextField, TextFieldInput } from '@yapp-plus/ui';
import { Check, ChevronDown, ImagePlus, X } from 'lucide-react';
import type { GatheringMember } from '../model/gathering-form';
import * as styles from './gathering-create-dialog.css';

/** 고른 이미지는 미리 보여 주기만 하고, 업로드는 저장할 때 합니다. */
export function GatheringImageField({
  error,
  onChange,
}: {
  error?: string;
  onChange: (files: File[]) => void;
}) {
  const [entries, setEntries] = useState<AttachmentInputFileEntry[]>([]);
  const [isRejected, setIsRejected] = useState(false);
  const message = isRejected ? '10MB 이하의 JPG·PNG 이미지 한 장만 고를 수 있어요.' : error;

  return (
    <Field.Root required invalid={message !== undefined}>
      <Field.Header>
        <Field.Label>
          대표 이미지
          <Field.RequiredIndicator />
        </Field.Label>
      </Field.Header>
      <AttachmentInput.Root
        accept={['image/jpeg', 'image/png']}
        maxFiles={1}
        maxFileSize={10 * 1024 * 1024}
        acceptedFileEntries={entries}
        onAcceptedFileEntriesChange={(next) => {
          setEntries(next);
          onChange(next.map(({ file }) => file));
          setIsRejected(false);
        }}
        onFileReject={() => setIsRejected(true)}
      >
        <AttachmentInput.HiddenInput />
        <AttachmentInput.Container>
          <AttachmentInput.Trigger
            aria-label="대표 이미지 추가"
            aria-invalid={message !== undefined || undefined}
          >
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
      {message && <Field.ErrorMessage role="alert">{message}</Field.ErrorMessage>}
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
 * 이름으로 찾은 회원을 추가하고 고른 회원을 칩으로 보여 줍니다. excluded는 다른 역할로 이미
 * 고른 회원이며 검색 결과에서 뺍니다.
 */
export function GatheringMemberField({
  label,
  indicator,
  placeholder,
  description,
  source,
  selected,
  excluded = [],
  error,
  onAdd,
  onRemove,
}: {
  label: string;
  indicator?: string;
  placeholder: string;
  description?: string;
  source: {
    members: readonly GatheringMember[];
    isPending: boolean;
    isError: boolean;
    onRetry: () => void;
  };
  selected: readonly GatheringMember[];
  excluded?: readonly GatheringMember[];
  error?: string;
  onAdd: (member: GatheringMember) => void;
  onRemove: (id: number) => void;
}) {
  const [query, setQuery] = useState('');
  const name = query.trim();
  const hiddenIds = new Set([...selected, ...excluded].map(({ id }) => id));
  const results = source.members.filter(
    (member) => member.name.includes(name) && !hiddenIds.has(member.id),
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
      {source.isError && (
        <div className={styles.loadError} role="alert">
          <span className={styles.help}>회원 목록을 불러오지 못했어요.</span>
          <ActionButton type="button" size="xsmall" variant="neutralWeak" onClick={source.onRetry}>
            다시 시도
          </ActionButton>
        </div>
      )}
      {name !== '' && results.length === 0 && !source.isError && (
        <output className={styles.help}>
          {source.isPending ? '회원 목록을 불러오는 중이에요.' : '검색 결과가 없어요.'}
        </output>
      )}
      {name !== '' && results.length > 0 && (
        <ul className={styles.results} aria-label={`${label} 검색 결과`}>
          {results.map((member) => (
            <li key={member.id}>
              <button
                type="button"
                className={styles.result}
                onClick={() => {
                  onAdd(member);
                  setQuery('');
                }}
              >
                {member.name} <span className={styles.help}>{member.position}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {selected.length > 0 && (
        <ul className={styles.chips} aria-label={`고른 ${label}`}>
          {selected.map((member) => (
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
