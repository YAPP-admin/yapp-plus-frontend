/** 소모임 공통 정보와 참여자 명단을 표시하고 활동 인증 본문은 상위에서 받습니다. */
import { Avatar, Grid, HStack, Tabs, VStack } from '@seed-design/react';
import { IconChevronLeftLine, IconPictureLine } from '@karrotmarket/react-monochrome-icon';
import { ActionButton, Badge, Icon, Text } from '@yapp-plus/ui';
import { ScreenPullToRefresh } from '@/shared/ui/screen-pull-to-refresh';
import { useState, type ReactNode } from 'react';
import { POSITION_LABELS } from '@/shared/lib/position-label';
import { getPositionProfileImage } from '@/shared/lib/position-profile-image';
import { ScreenActiveContext, useScreenActiveContext } from '@/shared/lib/screen-activity';
import type { StudyDetail, StudyDetailTab } from '../model/study-detail';
import infoIcon from './info.svg';
import * as styles from './study-detail-page.css';

/** 탭 전환 의도만 전달하며 선택된 탭과 같은 소모임의 인증 영역은 호출자가 공급합니다. */
export type StudyDetailPageProps = {
  study: StudyDetail;
  selectedTab: StudyDetailTab;
  onTabChange: (tab: StudyDetailTab) => void;
  activityContent: ReactNode;
  onBack: () => void;

  /** 실제 조회가 가능한 화면에서만 현재 탭을 갱신합니다. */
  onRefresh?: () => Promise<void>;
};

/** 탭을 전환해도 소모임 소개와 한 번 방문한 인증 영역의 상태를 유지합니다. */
export function StudyDetailPage({
  study,
  selectedTab,
  onTabChange,
  activityContent,
  onBack,
  onRefresh,
}: StudyDetailPageProps) {
  const screenActive = useScreenActiveContext();

  const content = (
    <article className={styles.page}>
      <StudyCover key={study.coverUrl} url={study.coverUrl} />
      <VStack align="flex-start" gap="x2" px="x5" pt="x3_5" pb="x4">
        <Badge tone="informative" variant="weak">
          소모임
        </Badge>
        <Text as="h1" textStyle="t8Bold">
          {study.title}
        </Text>
        <Text as="p" textStyle="t4Regular" color="fg.neutralMuted">
          {study.description}
        </Text>
      </VStack>
      <Tabs.Root
        className={styles.tabsRoot}
        size="medium"
        lazyMount
        unmountOnExit={false}
        value={selectedTab}
        onValueChange={(tab) => {
          if (tab === 'participants' || tab === 'activity') {
            onTabChange(tab);
          }
        }}
      >
        <Tabs.List className={styles.tabs} aria-label="소모임 상세">
          <Tabs.Trigger value="participants">참여자</Tabs.Trigger>
          <Tabs.Trigger value="activity">활동 인증</Tabs.Trigger>
          <Tabs.Indicator className={styles.indicator} aria-hidden="true" />
        </Tabs.List>
        <Tabs.Content
          className={styles.panel}
          value="participants"
          inert={selectedTab !== 'participants'}
        >
          <StudyParticipants study={study} />
        </Tabs.Content>
        <Tabs.Content className={styles.panel} value="activity" inert={selectedTab !== 'activity'}>
          <ScreenActiveContext value={screenActive && selectedTab === 'activity'}>
            {activityContent}
          </ScreenActiveContext>
        </Tabs.Content>
      </Tabs.Root>
    </article>
  );

  return onRefresh ? (
    <ScreenPullToRefresh header={<StudyDetailHeader onBack={onBack} />} onRefresh={onRefresh}>
      {content}
    </ScreenPullToRefresh>
  ) : (
    <>
      <StudyDetailHeader onBack={onBack} />
      {content}
    </>
  );
}

/** 조회 중이거나 실패해도 같은 위치에서 목록으로 돌아갈 수 있습니다. */
export function StudyDetailHeader({ onBack }: { onBack: () => void }) {
  return (
    <Grid as="header" columns="44px minmax(0, 1fr) 44px" align="center" className={styles.header}>
      <ActionButton
        type="button"
        variant="ghost"
        size="medium"
        layout="iconOnly"
        aria-label="뒤로가기"
        onClick={onBack}
      >
        <Icon svg={<IconChevronLeftLine />} />
      </ActionButton>
      <Text textStyle="t6Bold">소모임</Text>
      <span aria-hidden="true" />
    </Grid>
  );
}

function StudyCover({ url }: { url: string | undefined }) {
  const [failed, setFailed] = useState(false);

  return url && !failed ? (
    <img className={styles.cover} src={url} alt="" onError={() => setFailed(true)} />
  ) : (
    <VStack
      className={styles.cover}
      align="center"
      justify="center"
      bg="bg.neutralWeak"
      color="fg.neutralSubtle"
      aria-hidden="true"
    >
      <Icon size="x10" svg={<IconPictureLine />} />
    </VStack>
  );
}

function StudyParticipants({ study }: { study: StudyDetail }) {
  const recruiting = study.recruitment === 'open';

  return (
    <VStack gap="x4_5" px="x5" pt="x5" pb="x6">
      <VStack gap="x3">
        {study.recruitment === null && (
          <Text as="h2" textStyle="t5Bold">
            참여자 {study.participantCount}
            {study.capacity !== null && ` / ${study.capacity}`}명
          </Text>
        )}
        <ul className={styles.list}>
          {study.participants.map(({ id, name, position, generation, isLeader }, index) => (
            <HStack
              as="li"
              className={styles.participant}
              align="center"
              gap="x3"
              key={id ?? `${study.id}-${index}`}
            >
              <Avatar.Root size="42" className={styles.avatar}>
                <Avatar.Image src={getPositionProfileImage(position)} alt="" />
              </Avatar.Root>
              <VStack minWidth="0" flexGrow={1} gap="x0_5">
                <Text textStyle="t4Bold">{name}</Text>
                {(position !== null || generation !== null) && (
                  <HStack align="center" gap="x2" flexWrap="wrap">
                    {position !== null && (
                      <Text textStyle="t3Medium" color="fg.neutralSubtle">
                        {POSITION_LABELS[position]}
                      </Text>
                    )}
                    {position !== null && generation !== null && (
                      <span className={styles.divider} aria-hidden="true" />
                    )}
                    {generation !== null && (
                      <Text textStyle="t3Medium" color="fg.neutralSubtle">
                        {generation}기
                      </Text>
                    )}
                  </HStack>
                )}
              </VStack>
              {isLeader && (
                <Badge variant="weak" tone="brand">
                  모임장
                </Badge>
              )}
            </HStack>
          ))}
        </ul>
        {study.recruitment !== null && (
          <HStack align="center" gap="x3">
            {recruiting && <span aria-hidden="true" className={styles.vacancy} />}
            <Text textStyle="t4Medium" color="fg.neutralSubtle">
              {recruiting ? '모집 중' : '모집 마감'}
            </Text>
          </HStack>
        )}
      </VStack>
      {study.inquiry && (
        <HStack
          align="center"
          gap="x3"
          p="x3_5"
          minHeight="50px"
          bg="bg.neutralWeak"
          borderRadius="r2_5"
        >
          <img src={infoIcon} className={styles.infoIcon} alt="" />
          <Text as="p" textStyle="t4Regular">
            {study.inquiry}
          </Text>
        </HStack>
      )}
    </VStack>
  );
}
