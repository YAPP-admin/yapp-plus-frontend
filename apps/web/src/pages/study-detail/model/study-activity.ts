/** 소모임 활동 탭에 필요한 주차 정보와 공통 게시물의 인증 유형을 정의합니다. */
import type {
  GatheringActivityPostResponse,
  GatheringActivityPostDetailResponse,
  GatheringActivityResponse,
} from '@yapp-plus/api/generated';
import { z } from 'zod';
import type { MoimPostData } from '@/features/moim-post';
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

/** 목록과 상세에서 같은 시각과 주차 형식을 쓰고 상세의 읽기 주소만 사진으로 표시합니다. */
export function toCertificationPost(
  studyId: string,
  item: GatheringActivityPostResponse | GatheringActivityPostDetailResponse,
): StudyCertificationPost {
  const detail = 'photoUrls' in item ? item : undefined;
  const profile =
    detail?.authorProfileImageUrl && detail.authorId !== null
      ? httpsImage.safeParse(detail.authorProfileImageUrl).data
      : undefined;
  const parts = POST_DATE_TIME.formatToParts(new Date(item.createdAt));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((value) => value.type === type)?.value;
  return {
    id: String(item.id),
    kind: 'certification',
    studyId,
    weekId: String(item.week),
    weekLabel: `${item.week}주차`,
    author: {
      name: item.authorId === null ? '탈퇴 사용자' : (item.authorName ?? '탈퇴 사용자'),
      profileImageSrc: profile ?? getPositionProfileImage(null),
    },
    createdAtLabel: `${part('month')}.${part('day')} (${part('weekday')}) ${part('hour')}:${part('minute')}`,
    body: item.body ?? '',
    photos:
      detail?.photoUrls.map((url, index) => ({
        src: httpsImage.safeParse(url).data ?? '',
        alt: `활동 인증 사진 ${index + 1}`,
      })) ?? [],
    photoCount: 'photoCount' in item ? item.photoCount : item.photoUrls.length,
    likeCount: item.likeCount,
    commentCount: item.commentCount,
    isMine: false,
    canEdit: false,
    canDelete: false,
  };
}

/** 첫 페이지의 요약과 작성 권한을 사용하고, 글은 서버 순서대로 첫 등장만 보존합니다. */
export function toStudyActivity(studyId: string, pages: readonly GatheringActivityResponse[]) {
  const first = pages[0];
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
    .map((item) => toCertificationPost(studyId, item));
  return {
    weeks: (first?.weeks ?? []).map(({ week, completed }): StudyActivityWeek => ({
      id: String(week),
      label: `${week}주`,
      weekLabel: `${week}주차`,
      isCurrent: false,
      stamp: completed ? 'done' : 'none',
    })),
    posts,
    canCreateCertification: first?.canWrite ?? false,
  };
}
