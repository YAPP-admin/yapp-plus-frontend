/** 번개 정보를 표시하고 탐색과 참여 상태 변경은 상위에 위임합니다. */
import { useState, type ReactNode } from 'react';
import { IconChevronLeftLine, IconDot3VerticalLine } from '@karrotmarket/react-monochrome-icon';
import { Avatar, Grid, HStack, Skeleton, VStack } from '@seed-design/react';
import { ActionButton, Badge, Icon, Text } from '@yapp-plus/ui';
import { skeletonPlaceholder } from '@/shared/ui/skeleton.css';
import { ScreenPullToRefresh } from '@/shared/ui/screen-pull-to-refresh';
import { POSITION_LABELS } from '@/shared/lib/position-label';
import { getPositionProfileImage } from '@/shared/lib/position-profile-image';
import type { FlashDetail, FlashParticipant } from '../model/flash-detail';
import { ParticipationAction } from './participation-action';
import * as styles from './flash-detail-page.css';

const HEADER_BUTTON = { type: 'button', variant: 'ghost', layout: 'iconOnly' } as const;

/** 허용값과 콜백을 함께 전달한 행동만 표시하며 참여·취소 확정 시 번개 ID를 전달합니다. */
export type FlashDetailPageProps = {
  flash: FlashDetail;
  recruitment?: 'open' | 'closed';
  isParticipating: boolean;
  isHost: boolean;
  isPast: boolean;
  canJoin?: boolean;
  canCancelParticipation?: boolean;
  canOpenManagement?: boolean;
  canOpenMemories?: boolean;
  memoriesContent?: ReactNode;
  onJoin?: (flashId: string) => void;
  onCancelParticipation?: (flashId: string) => void;
  onOpenManagement?: () => void;
  onOpenMemories?: () => void;
  onBack: () => void;

  /** 실데이터 화면에서만 현재 번개와 참여 명단을 함께 갱신합니다. */
  onRefresh?: () => Promise<void>;
};

/** 정원은 표시 전용입니다. 모집 상태나 기록 접근 여부를 인원·시각에서 계산하지 않습니다. */
export function FlashDetailPage(props: FlashDetailPageProps) {
  const { flash, recruitment, isParticipating, isHost, canJoin, canCancelParticipation } = props;
  const open = recruitment === 'open';
  const participantCount = flash.participants?.length ?? flash.participantCount;
  const capacity = flash.capacity === undefined ? '' : `/${flash.capacity}`;
  const count = participantCount === undefined ? undefined : `${participantCount}${capacity}명`;
  const schedule = flash.dateLabel && `${flash.dateLabel} ${flash.time ?? '시간 추후 협의'}`;
  const deadline =
    recruitment === 'closed'
      ? (flash.manuallyClosedAtLabel ?? flash.deadlineLabel)
      : flash.deadlineLabel;
  const onParticipationConfirm = isParticipating
    ? canCancelParticipation && props.onCancelParticipation
    : canJoin && props.onJoin;

  const header = (
    <FlashDetailHeader
      onBack={props.onBack}
      onOpenManagement={isHost && props.canOpenManagement ? props.onOpenManagement : undefined}
    />
  );
  const content = (
    <VStack
      as="article"
      aria-label={props.isPast ? '지난 번개 상세' : '번개 상세'}
      className={styles.page}
      style={props.onRefresh ? { minHeight: '100%' } : undefined}
    >
      {!props.onRefresh && header}
      {flash.coverUrl && <FlashCover key={flash.coverUrl} url={flash.coverUrl} />}
      <VStack px="x5" pt="x3_5" pb="x6" gap="x4">
        <VStack align="flex-start" gap="x2">
          {recruitment && (
            <Badge variant="weak" tone={open ? 'positive' : 'neutral'}>
              {open ? '모집 중' : '마감'}
            </Badge>
          )}
          {flash.title && (
            <Text as="h1" textStyle="t8Bold">
              {flash.title}
            </Text>
          )}
          {flash.description && (
            <Text as="p" textStyle="t4Regular" color="fg.neutralMuted">
              {flash.description}
            </Text>
          )}
        </VStack>
        <Grid as="dl" columns="72px minmax(0, 1fr)" gap="x2" className={styles.info}>
          <InfoRow label="일시" value={schedule} />
          <InfoRow label="모집 인원" value={count} />
          <InfoRow label="모집 마감" value={deadline} />
        </Grid>
        {isParticipating && flash.openChatUrl && <OpenChat url={flash.openChatUrl} />}
      </VStack>
      {props.canOpenMemories && props.onOpenMemories && (
        <VStack className={styles.section} px="x5" py="x4" gap="x3">
          <ActionButton type="button" variant="ghost" onClick={props.onOpenMemories}>
            번개 기록 보기
          </ActionButton>
          {props.memoriesContent}
        </VStack>
      )}
      <VStack
        className={styles.section}
        style={flash.participants ? undefined : { display: 'none' }}
        px="x5"
        py="x6"
        gap="x4"
      >
        <HStack align="center" justify="space-between">
          <Text as="h2" textStyle="t5Bold">
            참여 멤버
          </Text>
          <Text textStyle="t4Medium" color="fg.neutralSubtle">
            {count}
          </Text>
        </HStack>
        <VStack as="ul" className={styles.list} gap="x3" aria-label="참여 멤버">
          {flash.participants?.map((member) => (
            <Participant key={member.id} member={member} />
          ))}
        </VStack>
      </VStack>
      {open && !isHost && onParticipationConfirm && (
        <VStack className={styles.footer}>
          <ParticipationAction
            key={flash.id}
            isParticipating={isParticipating}
            onConfirm={() => onParticipationConfirm(flash.id)}
          />
        </VStack>
      )}
    </VStack>
  );

  return props.onRefresh ? (
    <ScreenPullToRefresh header={header} onRefresh={props.onRefresh}>
      {content}
    </ScreenPullToRefresh>
  ) : (
    content
  );
}

/** 로딩과 오류 화면에서도 동일한 위치에서 목록으로 돌아갑니다. */
export function FlashDetailHeader({
  onBack,
  onOpenManagement,
}: {
  onBack: () => void;
  onOpenManagement?: () => void;
}) {
  return (
    <Grid as="header" columns="44px minmax(0, 1fr) 44px" align="center" className={styles.header}>
      <ActionButton {...HEADER_BUTTON} aria-label="뒤로가기" onClick={onBack}>
        <Icon svg={<IconChevronLeftLine />} color="fg.neutralMuted" />
      </ActionButton>
      <Text textStyle="t6Bold">번개</Text>
      {onOpenManagement && (
        <ActionButton {...HEADER_BUTTON} aria-label="번개 관리" onClick={onOpenManagement}>
          <Icon svg={<IconDot3VerticalLine />} color="fg.neutralMuted" />
        </ActionButton>
      )}
    </Grid>
  );
}

/** 본문과 명단을 모두 확인하기 전에는 이전 참여 정보를 표시하지 않습니다. */
export function FlashDetailLoading({ onBack }: { onBack: () => void }) {
  return (
    <>
      <FlashDetailHeader onBack={onBack} />
      <section aria-busy="true" aria-label="번개를 불러오고 있어요">
        <VStack aria-hidden="true" px="x5" py="x4" gap="x3">
          <Skeleton className={skeletonPlaceholder} width="65%" height="lineHeight.t8" />
          <Skeleton className={skeletonPlaceholder} width="85%" height="lineHeight.t4" />
          <Skeleton className={skeletonPlaceholder} width="full" height="120px" />
        </VStack>
      </section>
    </>
  );
}

function InfoRow({ label, value }: { label: string; value?: string }) {
  if (!value) {
    return null;
  }

  return (
    <>
      <Text as="dt" textStyle="t4Medium" color="fg.neutralSubtle">
        {label}
      </Text>
      <Text as="dd" textStyle="t4Medium" className={styles.value}>
        {value}
      </Text>
    </>
  );
}

function FlashCover({ url }: { url: string }) {
  const [failed, setFailed] = useState(false);

  return failed ? null : (
    <img className={styles.cover} src={url} alt="" onError={() => setFailed(true)} />
  );
}

function OpenChat({ url }: { url: string }) {
  if (!/^https:\/\/open\.kakao\.com\/[^\s]+$/u.test(url)) {
    return null;
  }

  return (
    <a
      className={styles.link}
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="오픈카톡방 입장"
    >
      <HStack className={styles.chat} align="center" px="x4" py="x3_5" gap="x3" borderRadius="r2_5">
        <VStack flexGrow={1} minWidth="0" gap="x0_5">
          <Text textStyle="t5Medium">오픈카톡방</Text>
          <Text textStyle="t4Regular" color="fg.neutralSubtle" className={styles.address}>
            {url.slice('https://'.length)}
          </Text>
        </VStack>
        <ActionButton asChild variant="neutralOutline" size="small">
          <span>입장</span>
        </ActionButton>
      </HStack>
    </a>
  );
}

function Participant({ member }: { member: FlashParticipant }) {
  const { name, teamName, position, isHost, isMe } = member;

  return (
    <HStack as="li" align="center" gap="x3">
      <Avatar.Root size="42" className={styles.avatar}>
        <Avatar.Image src={getPositionProfileImage(position)} alt="" />
      </Avatar.Root>
      <VStack flexGrow={1} minWidth="0" gap="x0_5">
        <Text textStyle="t4Bold">{name}</Text>
        {(teamName !== null || position !== null) && (
          <HStack align="center" gap="x2" flexWrap="wrap">
            {teamName && (
              <Text textStyle="t3Medium" color="fg.neutralSubtle">
                {teamName}
              </Text>
            )}
            {teamName && position && <span className={styles.divider} aria-hidden="true" />}
            {position && (
              <Text textStyle="t3Medium" color="fg.neutralSubtle">
                {POSITION_LABELS[position]}
              </Text>
            )}
          </HStack>
        )}
      </VStack>
      {isHost && (
        <Badge variant="weak" tone="brand">
          방장
        </Badge>
      )}
      {isMe && (
        <Badge variant="weak" tone="neutral">
          나
        </Badge>
      )}
    </HStack>
  );
}
