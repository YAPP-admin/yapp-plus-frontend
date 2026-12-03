/** 홈의 이번 주 공지를 세션 카드와 독립된 query 경계에서 보여주는 UI다. */
'use client';

import { skeletonPlaceholder } from '@/shared/ui/skeleton.css';
import { staticContentEnabled } from '@/features/static-content';

import { useThrowQueryError } from '@/shared/lib/query-error-policy';
import { useRefetchOnScreenReturn } from '@/shared/lib/screen-activity';
import { useSuspenseQuery } from '@tanstack/react-query';
import { IconChevronRightFill } from '@karrotmarket/react-monochrome-icon';
import { Badge } from '@yapp-plus/ui';
import { HStack, Skeleton, VStack } from '@seed-design/react';
import { Suspense } from 'react';
import { ActivityLink } from '@/app/navigation/activity-link';
import { Image } from '@/app/navigation/image';
import { useNativeAuthSession } from '@/features/auth';
import {
  memberNoticeCategoryLabel,
  memberNoticeListQueryOptions,
  type NoticeCategory,
} from '@/features/member-notice';
import { weeklyNotices } from '../model/weekly-notices';
import {
  chipBlue,
  chipGray,
  noticeCard,
  noticeLoadingCard,
  noticeChevron,
  noticeContent,
  noticeEmpty,
  noticeEmptyGraphic,
  noticeEmptyText,
  noticesSection,
  noticesSectionTitle,
  noticeTitle,
} from './home-page.css';
import { WeeklyNoticesErrorBoundary } from './weekly-notices-error-boundary';

/** 인증 가능 여부에 따라 이번 주 공지 query를 시작하고 오류를 섹션 안에서 복구한다. */
export function WeeklyNotices() {
  const { phase } = useNativeAuthSession();
  const canQuery =
    staticContentEnabled() ||
    phase === 'SIGNED_IN' ||
    (phase === 'BROWSER' && import.meta.env.DEV && import.meta.env.VITE_API_MOCKING === 'true');

  return (
    <VStack as="section" gap="x3" className={noticesSection} aria-label="이번 주 공지">
      <h2 className={noticesSectionTitle}>이번 주 공지</h2>
      {canQuery ? (
        <WeeklyNoticesErrorBoundary>
          <Suspense fallback={<WeeklyNoticesLoading />}>
            <WeeklyNoticesContent />
          </Suspense>
        </WeeklyNoticesErrorBoundary>
      ) : (
        <output>공지는 YAPP+ 앱에 로그인한 후 확인할 수 있어요.</output>
      )}
    </VStack>
  );
}

function WeeklyNoticesContent() {
  const { apiOptions } = useNativeAuthSession();
  const query = useSuspenseQuery(memberNoticeListQueryOptions('ALL', apiOptions));
  useRefetchOnScreenReturn(query);
  useThrowQueryError(query);
  const { data } = query;
  const notices = weeklyNotices(data);

  return (
    <>
      {notices.length ? (
        <VStack gap="x2_5">
          {notices.map((notice) => (
            <ActivityLink
              key={notice.postId}
              activityName="NoticeDetail"
              activityParams={{ noticeId: String(notice.postId) }}
              className={noticeCard}
              aria-label={notice.title}
            >
              <VStack gap="x2" className={noticeContent}>
                <HStack align="center" gap="x1_5">
                  <NoticeCategoryBadge category={notice.type} />
                </HStack>
                <p className={noticeTitle}>{notice.title}</p>
              </VStack>
              <span className={noticeChevron} aria-hidden="true">
                <IconChevronRightFill width={20} height={20} />
              </span>
            </ActivityLink>
          ))}
        </VStack>
      ) : (
        <output className={noticeEmpty}>
          <Image
            src="/images/notices/graphic-none.svg"
            alt=""
            width={66}
            height={54}
            className={noticeEmptyGraphic}
          />
          <p className={noticeEmptyText}>아직 공지사항이 없어요</p>
        </output>
      )}
    </>
  );
}

function NoticeCategoryBadge({ category }: { category: Exclude<NoticeCategory, 'ALL'> }) {
  return (
    <Badge
      variant="weak"
      tone={category === 'SESSION' ? 'informative' : 'neutral'}
      className={category === 'SESSION' ? chipBlue : chipGray}
    >
      {memberNoticeCategoryLabel(category)}
    </Badge>
  );
}

/** 실제 공지 카드의 배지·제목 공간을 예약하며 탐색 가능한 가짜 링크는 만들지 않습니다. */
function WeeklyNoticesLoading() {
  return (
    <VStack as="section" gap="x2_5" aria-label="이번 주 공지를 불러오고 있어요" aria-busy="true">
      {Array.from({ length: 3 }, (_, row) => (
        <div key={row} className={noticeLoadingCard} aria-hidden="true">
          <VStack gap="x2" grow className={noticeContent}>
            <Skeleton className={skeletonPlaceholder} width="64px" height="20px" radius="8" />
            <Skeleton className={skeletonPlaceholder} width="80%" height="lineHeight.t5" />
          </VStack>
        </div>
      ))}
    </VStack>
  );
}
