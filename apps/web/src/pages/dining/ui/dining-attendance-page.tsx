/** 회식 상세를 공유하고 차수별 입력 계약 확정 전에는 준비 상태만 표시합니다. */
import { BackButton } from '@/app/navigation/back-button';
import { useDiningDetail } from '../model/dining-query';
import { DiningQueryBoundary } from './dining-query-boundary';

/** 로딩·실패는 경계에 맡기고 화면은 조회에 성공한 회식만 표시합니다. */
export function DiningAttendancePage({ diningId }: { diningId: string }) {
  return (
    <main>
      <BackButton fallbackActivityName="DiningDetail" fallbackActivityParams={{ diningId }} />
      <h1>참석 여부</h1>
      <DiningQueryBoundary diningId={diningId}>
        <DiningAttendanceContent diningId={diningId} />
      </DiningQueryBoundary>
    </main>
  );
}

function DiningAttendanceContent({ diningId }: { diningId: string }) {
  const { data } = useDiningDetail(diningId);
  return (
    <>
      <h2>{data.title}</h2>
      <p>
        {data.state === 'OPEN' ? '참석 여부 변경은 준비 중이에요.' : '참석 조사가 마감되었어요.'}
      </p>
    </>
  );
}
