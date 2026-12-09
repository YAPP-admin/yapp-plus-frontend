/** 조회 전후에 같은 헤더를 유지하며 조회에 성공한 정산만 수정 링크를 제공합니다. */
import { Grid } from '@seed-design/react';
import { Text } from '@yapp-plus/ui';
import { ActivityLink } from '@/app/navigation/activity-link';
import { BackButton } from '@/app/navigation/back-button';
import * as styles from './settlement-status-page.css';

/** 수정 대상이 없으면 뒤로가기만 제공하며, 수금 완료 여부로 수정 진입을 제한하지 않습니다. */
export function SettlementStatusHeader({
  editTarget,
}: {
  editTarget?: { diningId: string; settlementId: string };
}) {
  return (
    <Grid
      as="header"
      columns="44px 1fr 44px"
      align="center"
      minHeight="54px"
      px="x4"
      bg="bg.layerDefault"
      className={styles.header}
    >
      <BackButton
        fallbackActivityName="SettlementList"
        fallbackActivityParams={{ tab: 'receive' }}
        iconOnly
      />
      <Text as="h1" textStyle="t6Bold">
        정산 현황
      </Text>
      {editTarget && (
        <ActivityLink
          className={styles.edit}
          activityName="SettlementEdit"
          activityParams={editTarget}
        >
          수정
        </ActivityLink>
      )}
    </Grid>
  );
}
