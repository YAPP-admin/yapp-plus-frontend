/** 선택한 주차의 대표 인증 글을 읽기 전용 패널로 표시합니다. 숨김·수정·삭제는 제공하지 않습니다. */
import { useState } from 'react';
import { Portal, SidePanel, Text, VStack } from '@seed-design/react';
import { useQuery } from '@tanstack/react-query';
import {
  detail10Options,
  type AdminGatheringCertificationRepresentativePostResponse,
} from '@yapp-plus/api/generated';
import { ActionButton } from '@yapp-plus/ui';
import { X } from 'lucide-react';
import { formatMemberName, formatPostedAt } from '../model/gathering-display';
import * as styles from './certification-panel.css';
import { GatheringErrorNotice } from './gathering-error';

/** 주차마다 key를 달리해 마운트해야 이전 주차의 글과 사진 상태가 남지 않습니다. */
export function CertificationPanel({
  gatheringId,
  gatheringTitle,
  week,
  onClose,
}: {
  gatheringId: string;
  gatheringTitle: string;
  week: number;
  onClose: () => void;
}) {
  const { data, error, isFetching, refetch } = useQuery(
    detail10Options({ path: { gatheringId, weekNumber: String(week) } }),
  );
  const post = data?.representativePost;
  const author = post ? ` · ${formatMemberName(post.authorName)}` : '';

  function renderContent() {
    if (data === undefined) {
      return error && !isFetching ? (
        <GatheringErrorNotice
          error={error}
          retryMessage="인증 글을 불러오지 못했어요."
          onRetry={() => void refetch()}
        />
      ) : (
        <output className={styles.message}>인증 글을 불러오는 중입니다.</output>
      );
    }

    // 목록을 조회한 뒤 작성자가 글을 지우면 주차는 있어도 대표 글이 없을 수 있습니다.
    if (!post) {
      return <p className={styles.message}>이 주차에 남아 있는 인증 글이 없어요.</p>;
    }

    return <CertificationPost post={post} onReloadPhotos={refetch} />;
  }

  return (
    <SidePanel.Root
      open
      size="small"
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
    >
      <Portal>
        <SidePanel.Backdrop className={styles.backdrop} />
        <SidePanel.Positioner>
          <SidePanel.Content className={styles.content}>
            <SidePanel.Header>
              <SidePanel.Title
                className={styles.title}
              >{`${week}주차 인증${author}`}</SidePanel.Title>
              <SidePanel.Description className={styles.description}>
                {gatheringTitle}
              </SidePanel.Description>
              <SidePanel.CloseButton aria-label="인증 글 닫기">
                <X aria-hidden="true" />
              </SidePanel.CloseButton>
            </SidePanel.Header>
            <SidePanel.Body>{renderContent()}</SidePanel.Body>
          </SidePanel.Content>
        </SidePanel.Positioner>
      </Portal>
    </SidePanel.Root>
  );
}

function CertificationPost({
  post,
  onReloadPhotos,
}: {
  post: AdminGatheringCertificationRepresentativePostResponse;
  onReloadPhotos: () => Promise<unknown>;
}) {
  const hiddenCommentCount = post.commentCount - post.comments.length;

  return (
    <VStack gap="x4">
      <ul className={styles.photos} aria-label="인증 사진">
        {post.photoUrls.map((url, index) => (
          <li key={url}>
            <CertificationPhoto
              url={url}
              label={`인증 사진 ${index + 1}`}
              onReload={onReloadPhotos}
            />
          </li>
        ))}
      </ul>

      {post.body !== null && <p className={styles.body}>{post.body}</p>}
      <Text as="p" textStyle="t2Regular" color="fg.neutralMuted">
        {`${formatPostedAt(post.createdAt)} 작성 · 좋아요 ${post.likeCount} · 댓글 ${post.commentCount}`}
      </Text>

      {post.comments.length > 0 && (
        <div className={styles.comments}>
          <table className={styles.commentTable} aria-label="댓글">
            <thead>
              <tr>
                <th scope="col">댓글</th>
                <th scope="col">작성자</th>
              </tr>
            </thead>
            <tbody>
              {post.comments.map(({ id, body, authorName }) => (
                <tr key={id}>
                  <td className={styles.commentBody}>{body}</td>
                  <td>{formatMemberName(authorName)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {hiddenCommentCount > 0 && (
        <Text as="p" textStyle="t2Regular" color="fg.neutralMuted">
          {`최근 댓글 ${post.comments.length}개만 보여요.`}
        </Text>
      )}
    </VStack>
  );
}

/** 사진 주소는 만료될 수 있으므로, 불러오지 못하면 글을 다시 조회해 새 주소를 받습니다. */
function CertificationPhoto({
  url,
  label,
  onReload,
}: {
  url: string;
  label: string;
  onReload: () => Promise<unknown>;
}) {
  const [isFailed, setIsFailed] = useState(false);
  const [isReloading, setIsReloading] = useState(false);

  async function reloadPhoto() {
    setIsReloading(true);

    try {
      await onReload();
      setIsFailed(false);
    } catch {
      setIsFailed(true);
    } finally {
      setIsReloading(false);
    }
  }

  if (!isFailed) {
    return <img className={styles.photo} src={url} alt={label} onError={() => setIsFailed(true)} />;
  }

  return (
    <div className={styles.photoError}>
      <p>{label}을 불러오지 못했어요.</p>
      <ActionButton
        size="small"
        variant="neutralWeak"
        loading={isReloading}
        onClick={() => void reloadPhoto()}
      >
        사진 다시 불러오기
      </ActionButton>
    </div>
  );
}
