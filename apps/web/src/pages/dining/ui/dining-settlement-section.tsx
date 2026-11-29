/** 정산 개시 이후 표시하는 읽기 전용 요약입니다. 등록은 개발 단계로 연결하고 본인 정산은 수금 현황으로 연결합니다. */
import { ActivityLink } from '@/app/navigation/activity-link';
import { List } from '@seed-design/react';
import { IconChevronRightLine } from '@karrotmarket/react-monochrome-icon';
import { ActionButton, Badge, Text } from '@yapp-plus/ui';
import { empty, footer, list, row, section, title } from './dining-settlement-section.css';

/** 카드에 필요한 표시값입니다. API의 정산자 myAmount(0)를 청구액으로 해석하지 않습니다. */
export type DiningSettlementSummary = Readonly<{
  /** 같은 회식 안에서 카드를 식별하는 정산 ID입니다. */
  id: string;
  /** 정산을 등록한 회원의 표시 이름입니다. */
  payerName: string;
  /** 정산자 ID와 현재 회원 ID가 같을 때만 나 배지를 표시합니다. */
  isMine: boolean;
  /** 정산자를 포함한 전체 인원입니다. */
  memberCount: number;
  /** 정산자가 정한 1인 청구 금액(원)이며 총액·미송금 합계가 아닙니다. */
  chargeAmount: number;
}>;

/** 입력이 빈 배열일 때만 빈 상태를 표시합니다. 미조회 상태를 빈 정산으로 취급하지 않습니다. */
export function DiningSettlementSection({
  items,
  diningId,
}: {
  items: readonly DiningSettlementSummary[];
  diningId: string;
}) {
  return (
    <>
      <section className={section}>
        <Text as="h2" textStyle="t5Bold">
          정산
        </Text>
        <Text as="p" textStyle="t4Regular" color="fg.neutralMuted">
          계산한 사람이 직접 정산해요. 운영진이 아니어도 되고, 따로 계산한 사람이 있다면 각자
          정산하면 돼요.
        </Text>
        {items.length === 0 ? (
          <Text as="p" textStyle="t4Regular" color="fg.placeholder" className={empty}>
            아직 정산이 없어요
          </Text>
        ) : (
          <List.Root className={list} aria-label="정산 목록">
            {items.map((item) => (
              <List.Item className={row} key={item.id}>
                <List.Content gap="x0_5">
                  <div className={title}>
                    <List.Title asChild>
                      <Text as="h3" textStyle="t5Bold">
                        {import.meta.env.DEV && item.isMine && /^\d+$/.test(item.id) ? (
                          <ActivityLink
                            activityName="SettlementStatus"
                            activityParams={{ diningId, settlementId: item.id }}
                          >
                            {item.payerName}님 정산
                          </ActivityLink>
                        ) : (
                          `${item.payerName}님 정산`
                        )}
                      </Text>
                    </List.Title>
                    {item.isMine && (
                      <Badge tone="neutral" variant="weak">
                        나
                      </Badge>
                    )}
                  </div>
                  <List.Detail asChild>
                    <Text as="p" textStyle="t4Regular" color="fg.neutralSubtle">
                      총 {item.memberCount}명
                    </Text>
                  </List.Detail>
                </List.Content>
                <List.Suffix gap="x1">
                  <Text textStyle="t5Bold">{item.chargeAmount.toLocaleString('ko-KR')}원</Text>
                  <IconChevronRightLine width={18} height={18} aria-hidden="true" />
                </List.Suffix>
              </List.Item>
            ))}
          </List.Root>
        )}
      </section>
      <footer className={footer}>
        {import.meta.env.DEV ? (
          <ActionButton size="large" variant="brandSolid" asChild>
            <ActivityLink activityName="SettlementCreate" activityParams={{ diningId }}>
              정산 추가하기
            </ActivityLink>
          </ActionButton>
        ) : (
          <ActionButton size="large" variant="brandSolid" disabled>
            정산 추가하기
          </ActionButton>
        )}
      </footer>
    </>
  );
}
