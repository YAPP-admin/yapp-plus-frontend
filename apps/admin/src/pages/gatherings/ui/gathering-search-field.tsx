/** 한글 조합이 끊기지 않게 입력값은 따로 두고, 입력이 멈추면 검색어를 URL에 전달합니다. */
import { useEffect, useRef, useState } from 'react';
import { Field, TextField } from '@seed-design/react';
import * as styles from './gatherings-page.css';

const SEARCH_DELAY_MS = 300;

/** 메뉴 이동이나 뒤로가기로 query가 바뀌면 입력값도 맞추고, 화면을 떠나면 대기 중인 검색을 취소합니다. */
export function GatheringSearchField({
  query,
  onSearch,
}: {
  query: string;
  onSearch: (query: string) => void;
}) {
  const [draft, setDraft] = useState(query);
  const appliedQueryRef = useRef(query);

  useEffect(() => {
    if (query !== appliedQueryRef.current) {
      appliedQueryRef.current = query;
      setDraft(query);
    }
  }, [query]);

  useEffect(() => {
    if (draft === appliedQueryRef.current) {
      return undefined;
    }

    const timer = setTimeout(() => {
      appliedQueryRef.current = draft;
      onSearch(draft);
    }, SEARCH_DELAY_MS);

    return () => clearTimeout(timer);
  }, [draft, onSearch]);

  return (
    <Field.Root className={styles.search}>
      <Field.Header>
        <Field.Label>소모임 이름 검색</Field.Label>
      </Field.Header>
      <TextField.Root value={draft} onValueChange={setDraft} size="large">
        <TextField.Input type="search" name="q" autoComplete="off" />
      </TextField.Root>
    </Field.Root>
  );
}
