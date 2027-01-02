/** 서버 참석 수와 이름·소속을 표시하며 조회 실패가 응답 요약을 가리지 않도록 경계를 둡니다. */
import { POSITION_LABELS } from '@/shared/lib/position-label';
import { Avatar, Box, HStack, ProgressCircle, Skeleton, VStack } from '@seed-design/react';
import { ActionButton, Text } from '@yapp-plus/ui';
import type { FallbackProps } from 'react-error-boundary';
import { Suspense } from 'react';
import { useLoadMoreObserver } from '@/shared/lib/use-load-more-observer';
import { getPositionProfileImage } from '@/shared/lib/position-profile-image';
import { LocalErrorBoundary } from '@/shared/ui/local-error-boundary';
import { ErrorState } from '@/shared/ui/error-state';
import { useDiningAttendees } from '../model/use-dining-attendees';
import { attendeeSection, meBadge } from './dining-attendance-section.css';
import { wrapText } from './dining-attendee-list.css';

/** 참석·불참 응답자에게만 마운트합니다. 초기 오류도 명단 영역 안에서 재시도합니다. */
export function DiningAttendeeList({
  diningId,
  attendingCount,
}: {
  diningId: string;
  attendingCount: number | null;
}) {
  const renderError = ({ resetErrorBoundary }: FallbackProps) => (
    <>
      <AttendingCount count={attendingCount} />
      <ErrorState
        variant="section"
        title="참석자 명단을 불러오지 못했어요."
        titleAs="h3"
        retryLabel="명단 다시 시도"
        onRetry={resetErrorBoundary}
      />
    </>
  );

  return (
    <Box as="section" className={attendeeSection} aria-label="참석자 명단">
      <LocalErrorBoundary key={diningId} fallbackRender={renderError}>
        <Suspense fallback={<DiningAttendeeLoading attendingCount={attendingCount} />}>
          <DiningAttendeeContent diningId={diningId} attendingCount={attendingCount} />
        </Suspense>
      </LocalErrorBoundary>
    </Box>
  );
}

function AttendingCount({ count }: { count: number | null }) {
  return (
    <Text as="h2" textStyle="t4Medium" color="fg.neutralSubtle">
      {count === null ? '참석자' : `참석 ${count}명`}
    </Text>
  );
}

function DiningAttendeeLoading({ attendingCount }: { attendingCount: number | null }) {
  return (
    <>
      <AttendingCount count={attendingCount} />
      <VStack
        as="section"
        mt="x3"
        gap="x3"
        aria-label="참석자 명단을 불러오고 있어요"
        aria-busy="true"
      >
        {Array.from({ length: 3 }, (_, index) => (
          <HStack key={index} gap="x3" aria-hidden="true">
            <Skeleton width="42px" height="42px" radius="full" />
            <Skeleton width="120px" height="lineHeight.t4" />
          </HStack>
        ))}
      </VStack>
    </>
  );
}

function DiningAttendeeContent({
  diningId,
  attendingCount,
}: {
  diningId: string;
  attendingCount: number | null;
}) {
  const query = useDiningAttendees(diningId);
  const count = query.data.attendingCount ?? attendingCount;
  const members = query.data.items;
  const loadMoreRef = useLoadMoreObserver(
    query.hasNextPage && !query.isFetching && !query.isFetchNextPageError,
    () => {
      void query.fetchNextPage({ cancelRefetch: false });
    },
  );

  return (
    <>
      <AttendingCount count={count} />
      <Box asChild mt="x3" p="0" mb="0">
        <ul aria-label="참석 회원">
          {members.map((member, index) => (
            <HStack
              as="li"
              key={member.recipientId ?? index}
              align="center"
              gap="x3"
              minHeight="42px"
              mt={index === 0 ? '0' : 'x3'}
            >
              <Avatar.Root size="42">
                <Avatar.Image src={getPositionProfileImage(member.position)} alt="" />
                <Avatar.Fallback>
                  <Skeleton width="full" height="full" radius="full" />
                </Avatar.Fallback>
              </Avatar.Root>
              <VStack flexGrow={1} minWidth="0" gap="x0_5" className={wrapText}>
                <Text textStyle="t4Bold">{member.name}</Text>
                <HStack gap="x2" flexWrap="wrap">
                  {member.teamName && (
                    <Text textStyle="t3Medium" color="fg.neutralSubtle">
                      {member.teamName}
                    </Text>
                  )}
                  {member.teamName && member.position && (
                    <Box
                      as="span"
                      width="1px"
                      height="10px"
                      bg="stroke.neutralWeak"
                      aria-hidden="true"
                    />
                  )}
                  {member.position && (
                    <Text textStyle="t3Medium" color="fg.neutralSubtle">
                      {POSITION_LABELS[member.position]}
                    </Text>
                  )}
                </HStack>
              </VStack>
              {member.isMe && (
                <Text textStyle="t1Bold" className={meBadge}>
                  나
                </Text>
              )}
            </HStack>
          ))}
        </ul>
      </Box>
      {!query.hasNextPage && !query.isFetchNextPageError && members.length === 0 && (
        <Box mt="x3">
          <Text as="p" textStyle="t4Regular">
            아직 참석자가 없어요.
          </Text>
        </Box>
      )}
      {query.isFetchNextPageError && (
        <VStack role="alert" mt="x3" gap="x2">
          <Text as="p" textStyle="t4Regular">
            다음 참석자 명단을 불러오지 못했어요.
          </Text>
          <ActionButton
            type="button"
            onClick={() => void query.fetchNextPage({ cancelRefetch: false })}
            loading={query.isFetchingNextPage}
            disabled={query.isFetchingNextPage}
          >
            명단 다시 시도
          </ActionButton>
        </VStack>
      )}
      {query.isFetchingNextPage && (
        <HStack justify="center" py="x4">
          <ProgressCircle.Root size="24" tone="neutral" aria-label="다음 참석자를 불러오고 있어요">
            <ProgressCircle.Track />
            <ProgressCircle.Range />
          </ProgressCircle.Root>
        </HStack>
      )}
      <Box ref={loadMoreRef} aria-hidden="true" />
    </>
  );
}
