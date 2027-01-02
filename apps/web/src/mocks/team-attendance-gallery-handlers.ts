/** 개발 화면 검수용 합성 팀 인증 조회 응답입니다. */
import { createMswHandlers } from '@yapp-plus/api/generated/msw';
import type {
  GenerationTeamPhotosResponse,
  WeeklyTeamPhotoFeedResponse,
} from '@yapp-plus/api/generated';
import { HttpResponse } from 'msw';

const imageUrlExpiresAt = () => new Date(Date.now() + 300_000).toISOString();

/** 실제 회원과 무관한 이름·식별자와 저장소의 샘플 그림만 사용합니다. */
export function createTeamAttendanceGalleryHandlers(baseUrl: string, origin: string) {
  const { pick } = createMswHandlers({ baseUrl });
  const imageUrl = `${origin}/images/home/team-session-sample-photo.png`;
  const photos = [
    { photoId: 101, teamId: 1, teamName: '웹 1팀', approvedAt: '2026-12-21T03:00:00Z' },
    { photoId: 102, teamId: 2, teamName: '앱 1팀', approvedAt: '2026-12-21T02:00:00Z' },
    { photoId: 103, teamId: 3, teamName: '서버 1팀', approvedAt: '2026-12-21T01:00:00Z' },
  ] as const;
  const gallery = (): GenerationTeamPhotosResponse => ({
    sessions: [
      {
        sessionId: 701,
        title: '이번 팀 세션',
        startsAt: '2026-12-20T05:00:00Z',
        photos: photos.map((photo) => ({
          ...photo,
          imageUrl,
          imageUrlExpiresAt: imageUrlExpiresAt(),
        })),
      },
      { sessionId: 702, title: '이전 팀 세션', startsAt: '2026-12-13T05:00:00Z', photos: [] },
    ],
  });
  const feed = (): WeeklyTeamPhotoFeedResponse => ({
    sessionId: 701,
    sessionTitle: '이번 팀 세션',
    items: [photos[2], photos[1], photos[0]].map((photo, index) => ({
      photoId: photo.photoId,
      teamId: photo.teamId,
      teamName: photo.teamName,
      uploader: { userId: photo.teamId, name: `회원 ${photo.teamId}`, position: 'WEB' },
      uploadedAt: `2026-12-20T0${3 - index}:00:00Z`,
      uploadedTime: `12.20 1${2 - index}:00`,
      attendedCount: 4,
      teamMemberCount: 5,
      imageUrl,
      imageUrlExpiresAt: imageUrlExpiresAt(),
    })),
  });

  return [
    pick.find7(() =>
      HttpResponse.json({
        sessionId: 701,
        sessionName: '이번 팀 세션',
        approvedTeamCount: 3,
        totalTeamCount: 4,
        teams: [
          ...photos.map((photo) => ({
            teamId: photo.teamId,
            teamName: photo.teamName,
            approved: true,
            uploaderPosition: 'WEB' as const,
          })),
          { teamId: 4, teamName: '디자인 1팀', approved: false, uploaderPosition: null },
        ],
      }),
    ),
    pick.find8(({ params }) =>
      params.generationId === '28'
        ? HttpResponse.json(gallery())
        : HttpResponse.json({ code: 'TEAM_PHOTO_NOT_ELIGIBLE' }, { status: 403 }),
    ),
    pick.read1(({ params }) => {
      if (params.sessionId === '701') {
        return HttpResponse.json(feed());
      }

      if (params.sessionId === '702') {
        return HttpResponse.json({ sessionId: 702, sessionTitle: '이전 팀 세션', items: [] });
      }

      return HttpResponse.json({ code: 'TEAM_PHOTO_NOT_FOUND' }, { status: 404 });
    }),
  ];
}
