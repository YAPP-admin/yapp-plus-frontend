/** 소모임 활동 탭과 인증 상세의 게시물·댓글을 표시용 데이터로 변환합니다. */
import type {
  GatheringActivityPostResponse,
  GatheringActivityPostDetailResponse,
  GatheringActivityResponse,
  GatheringCommentPageResponse,
} from '@yapp-plus/api/generated';
import { z } from 'zod';
import type { MoimPostComment, MoimPostData } from '@/features/moim-post';
import { getPositionProfileImage } from '@/shared/lib/position-profile-image';

/** label은 도장 아래의 짧은 문구, weekLabel은 목록 제목입니다. 이번 주 여부와 도장 상태는 독립적입니다. */
export type StudyActivityWeek = {
  readonly id: string;
  readonly label: string;
  readonly weekLabel: string;
  readonly isCurrent: boolean;
  readonly stamp: 'done' | 'none' | 'pending';
};

/** 소모임 ID와 주차 ID가 있는 인증 게시물만 활동 목록에 사용합니다. */
export type StudyCertificationPost = Extract<MoimPostData, { kind: 'certification' }>;

const POST_DATE_TIME = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  month: '2-digit',
  day: '2-digit',
  weekday: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

const httpsImage = z.url({ protocol: /^https$/ });

function authorAndTime(
  item: Pick<
    GatheringActivityPostResponse | GatheringActivityPostDetailResponse,
    'authorId' | 'authorName' | 'createdAt'
  >,
  profileUrl?: string | null,
) {
  const profile =
    item.authorId !== null && profileUrl ? httpsImage.safeParse(profileUrl).data : undefined;
  const parts = POST_DATE_TIME.formatToParts(new Date(item.createdAt));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((value) => value.type === type)?.value;

  return {
    author: {
      name: item.authorId === null ? '탈퇴 사용자' : (item.authorName ?? '탈퇴 사용자'),
      profileImageSrc: profile ?? getPositionProfileImage(null),
    },
    createdAtLabel: `${part('month')}.${part('day')} (${part('weekday')}) ${part('hour')}:${part('minute')}`,
  };
}

function formatCommentTime(value: string): string {
  const elapsed = Math.max(0, Date.now() - Date.parse(value));

  if (elapsed < 60_000) {
    return '방금';
  }

  if (elapsed < 3_600_000) {
    return `${Math.floor(elapsed / 60_000)}분 전`;
  }

  if (elapsed < 86_400_000) {
    return `${Math.floor(elapsed / 3_600_000)}시간 전`;
  }

  return `${Math.floor(elapsed / 86_400_000)}일 전`;
}

/** 서버 순서와 최초 작성 시각을 유지하며 페이지 경계에서 중복된 댓글은 한 번만 표시합니다. */
export function toCertificationComments(
  postId: string,
  userId: number | undefined,
  pages: readonly GatheringCommentPageResponse[],
): MoimPostComment[] {
  const seen = new Set<number>();

  return pages
    .flatMap(({ items }) => items)
    .filter(({ id }) => {
      if (seen.has(id)) {
        return false;
      }
      seen.add(id);

      return true;
    })
    .map((item) => ({
      id: String(item.id),
      postId,
      ...authorAndTime(item, item.authorProfileImageUrl),
      createdAtLabel: formatCommentTime(item.createdAt),
      body: item.body,
      edited: item.edited,
      isMine: item.authorId !== null && item.authorId === userId,
      canEdit: item.canEdit,
      canDelete: item.canDelete,
    }));
}

/** 작성자와 현재 참여자의 활동 권한이 확인될 때만 인증 글 수정·삭제를 허용합니다. */
export function toCertificationPost(
  studyId: string,
  item: GatheringActivityPostResponse | GatheringActivityPostDetailResponse,
  userId: number | undefined,
  canWrite: boolean,
): StudyCertificationPost {
  const isMine = item.authorId === userId;
  const detail = 'photoUrls' in item ? item : undefined;
  const urls = 'photoUrls' in item ? item.photoUrls : item.photoPreviewUrls;
  const photos = urls.map((url, index) => ({
    src: httpsImage.safeParse(url).data ?? '',
    alt: `활동 인증 사진 ${index + 1}`,
  }));

  return {
    id: String(item.id),
    kind: 'certification',
    studyId,
    weekId: String(item.week),
    weekLabel: `${item.week}주차`,
    ...authorAndTime(item, detail?.authorProfileImageUrl),
    body: item.body ?? '',

    // 상세는 저장 참조와 인덱스를 맞추고, 목록은 첫 두 장을 표시할 수 없으면 사진 수만 남깁니다.
    photos: detail || photos.slice(0, 2).every((photo) => photo.src) ? photos : [],
    photoCount: 'photoCount' in item ? item.photoCount : item.photoUrls.length,
    likeCount: item.likeCount,
    commentCount: item.commentCount,
    isMine,
    canEdit: isMine && canWrite,
    canDelete: isMine && canWrite,
  };
}

/** 활동 중인 참여자에게만 첫 페이지의 주차 범위가 이번 주까지임을 보장합니다. */
export function currentStudyWeek(activity: GatheringActivityResponse): number | undefined {
  if (!activity.canWrite || !activity.weeks.length) {
    return undefined;
  }

  return Math.max(...activity.weeks.map(({ week }) => week));
}

/** 첫 페이지의 요약과 작성 권한을 사용하고, 글은 서버 순서대로 첫 등장만 보존합니다. */
export function toStudyActivity(
  studyId: string,
  pages: readonly GatheringActivityResponse[],
  userId?: number,
) {
  const first = pages[0];
  const currentWeek = first && currentStudyWeek(first);
  const seenPostIds = new Set<number>();
  const posts = pages
    .flatMap(({ items }) => items)
    .filter(({ id }) => {
      if (seenPostIds.has(id)) {
        return false;
      }
      seenPostIds.add(id);

      return true;
    })
    .map((item) => toCertificationPost(studyId, item, userId, first?.canWrite ?? false));

  return {
    weeks: (first?.weeks ?? []).map(({ week, completed }): StudyActivityWeek => {
      const isCurrent = week === currentWeek;
      const incomplete = isCurrent ? 'pending' : 'none';

      return {
        id: String(week),
        label: `${week}주`,
        weekLabel: `${week}주차`,
        isCurrent,
        stamp: completed ? 'done' : incomplete,
      };
    }),
    posts,
    canCreateCertification: first?.canWrite ?? false,
  };
}
