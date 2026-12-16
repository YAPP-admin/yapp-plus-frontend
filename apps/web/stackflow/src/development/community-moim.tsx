/** 커뮤니티에서 기존 검수 예시를 표시하고 선택을 상위 탐색에 전달합니다. */
import { useEffect, useState } from 'react';
import { Snackbar, SnackbarProvider, useSnackbarAdapter } from '@yapp-plus/ui';
import { MoimListPage, type MoimFilter } from '@/pages/moim-list';
import { useScreenActiveContext } from '@/shared/lib/screen-activity';
import { SNACKBAR_REGION_STYLE } from '@/shared/ui/snackbar-region';
import { getPreviewItems } from './moim-list-preview';
import { DEFAULT_MOIM_SCENARIO } from './moim-preview-scenarios';

export function CommunityMoim({ onSelectStudy }: { onSelectStudy: (studyId: string) => void }) {
  return (
    <SnackbarProvider
      regionStyle={{
        ...SNACKBAR_REGION_STYLE,
        bottom: 'calc(var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)) + 150px)',
      }}
    >
      <CommunityMoimContent onSelectStudy={onSelectStudy} />
    </SnackbarProvider>
  );
}

function CommunityMoimContent({ onSelectStudy }: { onSelectStudy: (studyId: string) => void }) {
  const [filter, setFilter] = useState<MoimFilter>('all');
  const active = useScreenActiveContext();
  const snackbar = useSnackbarAdapter();

  useEffect(() => {
    if (!active) {
      snackbar.dismiss();
    }
  }, [active, snackbar]);

  function showNotice(message: string) {
    snackbar.dismiss();
    snackbar.create({
      render: () => <Snackbar message={message} actionLabel="확인" onAction={snackbar.dismiss} />,
    });
  }

  return (
    <MoimListPage
      items={getPreviewItems(DEFAULT_MOIM_SCENARIO.data)}
      filter={filter}
      onFilterChange={setFilter}
      onSelect={({ type, id }) => {
        if (type === 'study') {
          onSelectStudy(id);
        } else {
          showNotice('번개 상세는 아직 준비 중이에요');
        }
      }}
      onCreateFlash={() => showNotice('번개 만들기는 아직 준비 중이에요')}
      hasBottomNavigation
    />
  );
}
