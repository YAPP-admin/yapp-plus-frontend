/** 회원 공지 상세를 조회해 읽기 전용 제출·첨부 정보와 Markdown 본문을 보여준다. */
'use client';

import { useNoticeImageViewer } from '../model/use-notice-image-viewer';
import { useNoticeAnalytics } from '../model/use-notice-analytics';
import { staticContentEnabled } from '@/features/static-content';

import { useThrowQueryError } from '@/shared/lib/query-error-policy';
import { ScreenPullToRefresh } from '@/shared/ui/screen-pull-to-refresh';
import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { IconCheckmarkCircleFill } from '@karrotmarket/react-monochrome-icon';
import { ActionButton, PrefixIcon } from '@yapp-plus/ui';
import { useNativeAuthSession } from '@/features/auth';
import { NoticeErrorContent } from '@/features/member-notice';
import { noticeDetailData } from '../model/notice-detail-data';
import { memberNoticeDetailQueryOptions, noticeIdFromParam } from '../model/notice-detail-query';
import { useNoticeRead } from '../model/use-notice-read';
import {
  assignmentChip,
  confirmButton,
  confirmCount,
  confirmQuestion,
  confirmSection,
  confirmTextGroup,
  container,
  dateText,
  dDayChip,
  etcChip,
  headerSection,
  metaBox,
  metaInfoRow,
  metaLabel,
  metaLink,
  metaRow,
  metaValue,
  sessionChip,
  titleText,
} from './notice-detail-page.css';
import { NoticeDetailHeader } from './notice-detail-header';
import { NoticeGallery } from './notice-gallery';

/** Stackflow에서 문자열로 전달한 공지 ID를 상세 query 경계에 연결한다. */
export function NoticeDetailPage({ noticeId }: { noticeId: string }) {
  const { phase, session } = useNativeAuthSession();
  const postId = noticeIdFromParam(noticeId);
  const canQuery =
    staticContentEnabled() ||
    phase === 'SIGNED_IN' ||
    (phase === 'BROWSER' && import.meta.env.DEV && import.meta.env.VITE_API_MOCKING === 'true');

  if (!postId) {
    return <NoticeDetailErrorContent />;
  }

  if (!canQuery) {
    return (
      <NoticeDetailErrorContent descriptionText="YAPP+ 앱에 로그인한 후 공지를 확인할 수 있어요." />
    );
  }

  return (
    <NoticeDetailContent
      key={`${postId}:${session?.sessionId}:${session?.userId}`}
      postId={postId}
    />
  );
}

function NoticeDetailContent({ postId }: { postId: number }) {
  const { apiOptions, session } = useNativeAuthSession();
  const readMutation = useNoticeRead({
    apiOptions,
    postId,
    owner: session,
  });
  const queryOptions = memberNoticeDetailQueryOptions(postId, apiOptions);
  const client = useQueryClient();
  const query = useSuspenseQuery(queryOptions);
  useThrowQueryError(query);
  const { data } = query;
  const detail = noticeDetailData(data);
  const { endRef, contentRef, confirmRead, clickLink } = useNoticeAnalytics(postId, detail.type);
  const viewer = useNoticeImageViewer();
  const categoryChipClass = getCategoryChipClass(detail.type);
  const isAcknowledgeDisabled = readMutation.isPending || !navigator.onLine;
  const acknowledgeLabel = readMutation.isPending ? '확인 중' : '확인했어요';

  const handleAcknowledge = () => {
    // 완료 버튼의 브랜드 색상을 유지하면서 중복 저장과 분석 이벤트는 차단한다.
    if (detail.read || isAcknowledgeDisabled) {
      return;
    }
    confirmRead();
    readMutation.mutate({ path: { postId } });
  };

  return (
    <ScreenPullToRefresh
      header={<NoticeDetailHeader categoryLabel={detail.categoryLabel} />}
      disabled={viewer.imageId !== null || readMutation.isPending || staticContentEnabled()}
      onRefresh={() => client.invalidateQueries({ queryKey: queryOptions.queryKey, exact: true })}
    >
      <main className={container}>
        <section className={headerSection}>
          <h1 className={titleText}>{detail.title}</h1>
          <div className={metaInfoRow}>
            <span className={categoryChipClass}>{detail.categoryLabel}</span>
            {detail.deadline ? <span className={dDayChip}>{detail.deadline.dDay}</span> : null}
            <time className={dateText} dateTime={detail.createdDate}>
              {detail.createdDateLabel}
            </time>
          </div>
        </section>

        {detail.deadline ? (
          <NoticeAssignment detail={detail.deadline} onLinkClick={() => clickLink('submission')} />
        ) : null}

        <NoticeGallery
          markdown={detail.contentMarkdown}
          images={detail.images}
          viewer={viewer}
          contentRef={contentRef}
        />

        <section ref={endRef} className={confirmSection} aria-label="공지 확인">
          <div className={confirmTextGroup}>
            <p className={confirmQuestion}>공지를 다 읽으셨나요?</p>
            <p className={confirmCount}>지금까지 {detail.readCount}명이 확인했어요!</p>
          </div>
          <ActionButton
            type="button"
            variant={detail.read ? 'brandSolid' : 'neutralWeak'}
            size="medium"
            className={confirmButton}
            disabled={isAcknowledgeDisabled}
            loading={readMutation.isPending}
            onClick={handleAcknowledge}
          >
            <PrefixIcon svg={<IconCheckmarkCircleFill />} />
            <span>{acknowledgeLabel}</span>
          </ActionButton>
          {readMutation.isError ? <output role="alert">확인 저장에 실패했어요.</output> : null}
        </section>
      </main>
    </ScreenPullToRefresh>
  );
}

function NoticeAssignment({
  detail,
  onLinkClick,
}: {
  detail: NonNullable<ReturnType<typeof noticeDetailData>['deadline']>;
  onLinkClick: () => void;
}) {
  return (
    <section className={metaBox} aria-label="제출 안내">
      <div className={metaRow}>
        <span className={metaLabel}>제출 기한</span>
        <time className={metaValue}>{detail.label}까지</time>
      </div>
      <div className={metaRow}>
        <span className={metaLabel}>제출 대상</span>
        <span className={metaValue}>{detail.positions}</span>
      </div>
      <div className={metaRow}>
        <span className={metaLabel}>제출 방법</span>
        <span className={metaValue}>
          <a
            onClick={onLinkClick}
            onAuxClick={(event) => {
              if (event.button === 1) {
                onLinkClick();
              }
            }}
            href={detail.submissionUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={metaLink}
          >
            🔗 {detail.submissionLinkText}
          </a>
        </span>
      </div>
    </section>
  );
}

function getCategoryChipClass(category: ReturnType<typeof noticeDetailData>['type']) {
  switch (category) {
    case 'ASSIGNMENT':
      return assignmentChip;
    case 'SESSION':
      return sessionChip;
    case 'OPERATION':
      return etcChip;
    default:
      return etcChip;
  }
}

function NoticeDetailErrorContent({ descriptionText }: { descriptionText?: string }) {
  return (
    <>
      <NoticeDetailHeader categoryLabel="공지사항" />
      <main className={container}>
        <NoticeErrorContent descriptionText={descriptionText} />
      </main>
    </>
  );
}
