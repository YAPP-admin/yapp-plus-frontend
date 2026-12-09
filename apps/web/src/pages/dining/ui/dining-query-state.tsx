/** 뒤풀이 조회 불가·빈 결과를 안내합니다. 조회 오류는 공통 ErrorState가 담당합니다. */
import { Text } from '@yapp-plus/ui';
import { content } from '@/shared/ui/page.css';

/** 조회가 필요하지 않은 상태의 안내 문구만 표시합니다. */
export function DiningQueryState({ message }: { message: string }) {
  return (
    <output className={content}>
      <Text as="span" textStyle="t4Regular">
        {message}
      </Text>
    </output>
  );
}
