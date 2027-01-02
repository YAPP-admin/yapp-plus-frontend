/** 운영 라우트와 분리한 정산 UI 검수 화면입니다. 이 모듈은 DEV에서만 로드합니다. */
import { useState } from 'react';
import { NotFoundPage } from '@/pages/not-found';
import { DiningDetailPage } from '@/pages/dining';
import { PageShell } from '@/app/layouts/page-shell';
import { ActivityScreen } from '../activities/activity-screen';
import { getSettlementDevelopmentFixtures } from './settlement-fixtures';

/** 회식 정보는 기존 개발 API 모킹으로 읽고 정산 표시값만 시나리오별로 공급합니다. */
export function DiningSettlementPreview() {
  const [scenario, setScenario] = useState<'empty' | 'single' | 'multiple'>('empty');
  const fixtures = getSettlementDevelopmentFixtures();

  if (!fixtures) {
    return (
      <ActivityScreen title="페이지 없음">
        <NotFoundPage />
      </ActivityScreen>
    );
  }
  const settlements = fixtures.scenarios[scenario].map((item) => ({
    id: item.id,
    payerName: item.payerId === fixtures.currentMemberId ? '이야뿌' : '최야뿌',
    isMine: item.payerId === fixtures.currentMemberId,
    memberCount: item.memberIds.length,
    chargeAmount: item.chargeAmount,
  }));

  return (
    <ActivityScreen title="정산 UI 미리보기">
      <PageShell header={null} plain>
        <fieldset>
          <legend>개발용 정산 건수 (API 모킹 필요)</legend>
          {(['empty', 'single', 'multiple'] as const).map((value, index) => (
            <label key={value}>
              <input
                type="radio"
                name="settlement-scenario"
                checked={scenario === value}
                onChange={() => setScenario(value)}
              />
              {index}건
            </label>
          ))}
        </fieldset>
        <DiningDetailPage diningId="3" settlements={settlements} />
      </PageShell>
    </ActivityScreen>
  );
}
