/** 홈 뒤풀이 배너의 운영 조회·복구를 세션 카드와 분리하고 기존 상세 탐색을 유지합니다. */
import { useQuery } from '@tanstack/react-query';
import { Text } from '@yapp-plus/ui';
import { ActivityLink } from '@/app/navigation/activity-link';
import { useNativeAuthSession } from '@/features/auth';
import { useRefetchOnScreenReturn } from '@/shared/lib/screen-activity';
import { useErrorBoundaryPolicy } from '@/shared/ui/error-boundary-policy';
import { useHomeDiningAnalytics } from '../model/home-dining-analytics';
import { homeDiningQueryOptions } from '../model/home-dining-query';
import { diningBanner, diningBannerTitle, diningBannerAction } from './home-page.css';

type DiningBannerItem = { id: string; title: string };

/** 명시적인 미리보기 입력이 없으면 환경에 관계없이 운영 목록을 조회합니다. */
export function HomeDiningBanner({ preview }: { preview?: DiningBannerItem }) {
  if (preview) {
    return <DiningBannerLink dining={preview} />;
  }
  return <HomeDiningBannerContent />;
}

function HomeDiningBannerContent() {
  const { apiOptions } = useNativeAuthSession();
  const { shouldRethrow } = useErrorBoundaryPolicy();
  const query = useQuery({ ...homeDiningQueryOptions(apiOptions), throwOnError: shouldRethrow });
  // 보조 배너의 일반 오류는 숨기되 인증 오류는 상위로 전달하고, 실패한 조회는 복귀 때 재시도합니다.
  useRefetchOnScreenReturn(query, query.isError ? 'always' : 'stale');
  // Android와 동일하게 응답 여부·마감 임박순 정렬 없이 첫 페이지에서 고릅니다.
  const dining = query.isError
    ? undefined
    : query.data?.find((item) => Date.parse(item.deadline) > query.dataUpdatedAt);
  const analytics = useHomeDiningAnalytics(dining);
  return dining ? (
    <DiningBannerLink
      dining={{ id: String(dining.afterpartyId), title: dining.title }}
      analytics={analytics}
    />
  ) : null;
}

function DiningBannerLink({
  dining,
  analytics,
}: {
  dining: DiningBannerItem;
  analytics?: ReturnType<typeof useHomeDiningAnalytics>;
}) {
  return (
    <ActivityLink
      activityName="DiningDetail"
      activityParams={{ diningId: dining.id, ...(analytics && { source: 'home_banner' }) }}
      onClick={analytics?.onClick}
      className={diningBanner}
    >
      <Text ref={analytics?.titleRef} textStyle="t3Bold" className={diningBannerTitle}>
        {dining.title}
      </Text>
      <Text textStyle="t2Regular" className={diningBannerAction}>
        투표하기
      </Text>
    </ActivityLink>
  );
}
