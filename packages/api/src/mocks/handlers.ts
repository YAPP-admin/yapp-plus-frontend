import { base, en, Faker } from '@faker-js/faker';
import { http, HttpResponse, type JsonBodyType, onUnhandledRequest } from 'msw';
import type { ZodType } from 'zod';
import type {
  AdminAfterpartyResponse,
  AdminAttendanceListResponse,
  NotificationHistoryItemResponse,
  OverrideAttendanceRequest,
} from '../generated/types.gen';

import * as generatedFaker from '../generated/@faker-js/faker.gen';
import { createMswHandlers } from '../generated/msw.gen';
import * as schemas from '../generated/zod.gen';
import * as fixtures from './fixtures';

function normalizeBaseUrl(value: string): string {
  if (!/^https?:\/\//.test(value)) {
    throw new Error('모킹 API 주소는 절대 HTTP(S) URL이어야 합니다.');
  }
  const url = new URL(value);
  if (url.username || url.password || url.search || url.hash) {
    throw new Error('모킹 API 주소에는 인증 정보·query·hash를 포함할 수 없습니다.');
  }
  return `${url.origin}${url.pathname.replace(/\/+$/, '')}`;
}

function response(body: JsonBodyType, schema: ZodType, status: number) {
  // 검증된 모의 응답은 원래 JSON 값을 사용합니다.
  if (!schema.safeParse(body).success) {
    return new HttpResponse('모의 응답이 생성 계약과 일치하지 않습니다.', { status: 501 });
  }
  return body === undefined
    ? new HttpResponse(null, { status })
    : HttpResponse.json(body, { status });
}

function fakerResponse(
  factory: (options?: generatedFaker.Options) => JsonBodyType,
  schema: ZodType,
  status = 200,
) {
  return () => {
    // 요청 순서나 다른 테스트가 전역 Faker 상태를 바꾸지 못하도록 매번 독립 인스턴스를 사용합니다.
    const faker = new Faker({ locale: [en, base] });
    faker.seed(107);
    faker.setDefaultRefDate('2026-10-26T00:00:00Z');
    return response(factory({ faker }), schema, status);
  };
}

function fixedResponse(body: JsonBodyType, schema: ZodType) {
  return () => response(body, schema, 200);
}

type AttendanceOverrideStatus = OverrideAttendanceRequest['statuses'][number];

function scoreDeltaForStatus(status: AttendanceOverrideStatus) {
  switch (status) {
    case 'PRESENT':
      return 0;
    case 'LATE_ONE_HOUR':
    case 'EARLY_LEAVE_ONE_HOUR':
      return -4;
    case 'LATE_THREE_HOUR':
    case 'EARLY_LEAVE_THREE_HOUR':
      return -8;
    case 'UNEXCUSED_LATE_ONE_HOUR':
    case 'UNEXCUSED_EARLY_LEAVE_ONE_HOUR':
      return -10;
    case 'UNEXCUSED_LATE_THREE_HOUR':
    case 'UNEXCUSED_EARLY_LEAVE_THREE_HOUR':
      return -14;
    case 'ABSENT':
      return -12;
    case 'UNEXCUSED_ABSENT':
      return -20;
  }
  return 0;
}

function scoreDeltaForStatuses(statuses: AttendanceOverrideStatus[]) {
  return statuses.reduce((total, status) => total + scoreDeltaForStatus(status), 0);
}

function statusForStatuses(
  statuses: AttendanceOverrideStatus[],
): AdminAttendanceListResponse['items'][number]['status'] {
  const [firstStatus] = statuses;
  if (firstStatus === undefined) {
    return 'UNDECIDED';
  }
  switch (firstStatus) {
    case 'LATE_ONE_HOUR':
    case 'LATE_THREE_HOUR':
    case 'UNEXCUSED_LATE_ONE_HOUR':
    case 'UNEXCUSED_LATE_THREE_HOUR':
    case 'EARLY_LEAVE_ONE_HOUR':
    case 'EARLY_LEAVE_THREE_HOUR':
    case 'UNEXCUSED_EARLY_LEAVE_ONE_HOUR':
    case 'UNEXCUSED_EARLY_LEAVE_THREE_HOUR':
      if (firstStatus.includes('LATE')) {
        return firstStatus.includes('THREE') ? 'LATE_THREE_HOUR' : 'LATE_ONE_HOUR';
      }
      return firstStatus.includes('THREE') ? 'EARLY_LEAVE_THREE_HOUR' : 'EARLY_LEAVE_ONE_HOUR';
    case 'PRESENT':
      return 'PRESENT';
    case 'ABSENT':
    case 'UNEXCUSED_ABSENT':
      return 'ABSENT';
    default:
      return 'UNDECIDED';
  }
}

function effectiveStatusForStatuses(
  statuses: AttendanceOverrideStatus[],
): AdminAttendanceListResponse['items'][number]['effectiveStatus'] {
  const hasLate = statuses.some((status) => status.includes('LATE'));
  const hasEarlyLeave = statuses.some((status) => status.includes('EARLY_LEAVE'));
  if (hasLate && hasEarlyLeave) {
    return 'LATE_AND_EARLY_LEAVE';
  }
  if (hasLate) {
    return 'LATE';
  }
  if (hasEarlyLeave) {
    return 'EARLY_LEAVE';
  }
  if (statuses.includes('PRESENT')) {
    return 'PRESENT';
  }
  if (statuses.includes('ABSENT') || statuses.includes('UNEXCUSED_ABSENT')) {
    return 'ABSENT';
  }
  return 'UNDECIDED';
}

export function createApiMockHandlers(
  baseUrl: string,
  options: { scenario?: 'default' | 'empty' | 'cancel-not-found' } = {},
) {
  const empty = options.scenario === 'empty';
  const cancelNotFound = options.scenario === 'cancel-not-found';
  const factory = createMswHandlers({
    baseUrl: normalizeBaseUrl(baseUrl),
    responseFallback: 'error',
  });
  const normalizedBaseUrl = normalizeBaseUrl(baseUrl);
  const notificationHistory: NotificationHistoryItemResponse[] = empty
    ? []
    : [...fixtures.adminNotifications.items];
  let nextNotificationId =
    notificationHistory.reduce((maxId, notification) => Math.max(maxId, notification.id), 0) + 1;
  const attendanceBySession = new Map<string, AdminAttendanceListResponse>();
  const afterpartyHistory: AdminAfterpartyResponse[] = empty
    ? []
    : fixtures.adminAfterparties.map((afterparty) => ({
        ...afterparty,
        invitationRoles: afterparty.invitationRoles ? [...afterparty.invitationRoles] : undefined,
        counts: afterparty.counts ? { ...afterparty.counts } : undefined,
      }));

  function getNotificationPage(cursor: string | null) {
    const pageSize = 4;
    const pageIndex = cursor === null ? 0 : Number(cursor.replace('mock-page-', '')) - 1;
    const start = Number.isInteger(pageIndex) && pageIndex >= 0 ? pageIndex * pageSize : 0;
    const items = notificationHistory.slice(start, start + pageSize);
    const nextCursor =
      start + items.length < notificationHistory.length ? `mock-page-${pageIndex + 2}` : null;
    return { items, nextCursor };
  }

  function getAttendance(sessionKey: string) {
    const existing = attendanceBySession.get(sessionKey);
    if (existing !== undefined) {
      return existing;
    }

    const attendance = empty
      ? { items: [], nextCursor: null }
      : generatedFaker.fakeList10Response200({
          faker: (() => {
            const faker = new Faker({ locale: [en, base] });
            faker.seed(107);
            faker.setDefaultRefDate('2026-10-26T00:00:00Z');
            return faker;
          })(),
        });
    attendanceBySession.set(sessionKey, attendance);
    return attendance;
  }

  // 명시한 Faker·대표 응답이 우선하며, 미연결 API는 생성 핸들러의 명세 예제 또는 501을 사용합니다.
  return [
    http.get(`${normalizedBaseUrl}/api/admin/notifications`, ({ request }) =>
      response(
        getNotificationPage(new URL(request.url).searchParams.get('cursor')),
        schemas.zHistoryResponse,
        200,
      ),
    ),
    http.post(`${normalizedBaseUrl}/api/admin/notifications`, async ({ request }) => {
      const parsedBody = schemas.zCreate3Body.safeParse(await request.json());
      if (!parsedBody.success) {
        return new HttpResponse('잘못된 알림 요청입니다.', { status: 400 });
      }

      const body = parsedBody.data;
      const id = nextNotificationId;
      nextNotificationId += 1;
      const scheduledAt = body.scheduledAt ?? null;
      notificationHistory.unshift({
        id,
        content: body.content,
        targetRole: body.targetRole,
        position: body.position,
        status: scheduledAt === null ? 'IN_PROGRESS' : 'SCHEDULED',
        referenceAt: scheduledAt ?? new Date().toISOString(),
      });

      return response(
        { id, status: scheduledAt === null ? 'QUEUED' : 'SCHEDULED', scheduledAt },
        schemas.zCreate3Response,
        202,
      );
    }),
    http.post(
      `${normalizedBaseUrl}/api/admin/notifications/:notificationId/cancel`,
      ({ params }) => {
        if (cancelNotFound) {
          return HttpResponse.json(
            { code: 'NOTIFICATION_NOT_FOUND', message: 'private' },
            { status: 404 },
          );
        }

        const notificationId = Number(params.notificationId);
        const notification = notificationHistory.find((item) => item.id === notificationId);
        if (notification !== undefined) {
          notification.status = 'CANCELED';
        }
        return new HttpResponse(null, { status: 204 });
      },
    ),
    http.get(
      `${normalizedBaseUrl}/api/admin/generations/:generationId/afterparties`,
      ({ request, params }) => {
        const generationId = Number(params.generationId);
        const period = new URL(request.url).searchParams.get('period') ?? 'UPCOMING';
        const items = afterpartyHistory.filter(
          (afterparty) =>
            afterparty.generationId === generationId &&
            (period === 'PAST' ? afterparty.state === 'ENDED' : afterparty.state !== 'ENDED'),
        );
        return response({ items, nextCursor: null }, schemas.zAdminAfterpartyPageResponse, 200);
      },
    ),
    http.post(
      `${normalizedBaseUrl}/api/admin/generations/:generationId/afterparties`,
      async ({ request, params }) => {
        const rawBody = await request.json();
        const requestBody =
          typeof rawBody === 'object' && rawBody !== null && !Array.isArray(rawBody)
            ? (rawBody as Record<string, unknown>)
            : {};
        const parsedBody = schemas.zAfterpartyCreateRequest.safeParse({
          ...requestBody,
          // 생성 계약은 offset 포함 ISO8601이므로, offset을 허용하지 않는 생성 Zod 스키마에
          // 전달할 때만 UTC 문자열로 정규화한다. 응답에는 원래 입력을 그대로 보존한다.
          startsAt: normalizeMockDateForSchema(requestBody.startsAt),
          deadline: normalizeMockDateForSchema(requestBody.deadline),
        });
        if (!parsedBody.success) {
          return new HttpResponse('잘못된 뒤풀이 생성 요청입니다.', { status: 400 });
        }

        const generationId = Number(params.generationId);
        const generation = fixtures.adminGenerations.generations.find(
          (item) => item.generationId === generationId,
        );
        if (generation === undefined) {
          return HttpResponse.json(
            { code: 'GENERATION_NOT_FOUND', message: '기수를 찾을 수 없습니다.' },
            { status: 404 },
          );
        }

        const body = {
          ...parsedBody.data,
          startsAt:
            typeof requestBody.startsAt === 'string'
              ? requestBody.startsAt
              : parsedBody.data.startsAt,
          deadline:
            typeof requestBody.deadline === 'string'
              ? requestBody.deadline
              : parsedBody.data.deadline,
        };
        const afterpartyId =
          afterpartyHistory.reduce(
            (maxId, afterparty) => Math.max(maxId, afterparty.afterpartyId ?? 0),
            9000,
          ) + 1;
        const totalCount = body.invitationRoles.reduce(
          (count, role) => count + getMockRecipientCount(role),
          0,
        );
        const created: AdminAfterpartyResponse = {
          hyperlink: body.hyperlink ?? null,
          afterpartyId,
          generationId,
          generationNumber: generation.generationNumber,
          title: body.title,
          content: body.content,
          startsAt: body.startsAt,
          startsAtDisplay: formatMockDateTime(body.startsAt),
          deadline: body.deadline,
          deadlineDisplay: formatMockDateTime(body.deadline),
          invitationRoles: body.invitationRoles,
          state: 'OPEN',
          counts: {
            totalCount,
            respondedCount: 0,
            attendingCount: 0,
            notAttendingCount: 0,
            unansweredCount: totalCount,
          },
        };
        afterpartyHistory.unshift(created);
        return response(created, schemas.zAdminAfterpartyResponse, 201);
      },
    ),
    http.get(
      `${normalizedBaseUrl}/api/admin/generations/:generationId/afterparties/recipient-count`,
      ({ request, params }) => {
        const roles = new URL(request.url).searchParams
          .getAll('roles')
          .filter(isMockInvitationRole);
        const recipientCount = roles.reduce(
          (count, role) => count + getMockRecipientCount(role),
          0,
        );
        return response(
          { generationId: Number(params.generationId), invitationRoles: roles, recipientCount },
          schemas.zAfterpartyRecipientCountResponse,
          200,
        );
      },
    ),
    http.get(`${normalizedBaseUrl}/api/admin/afterparties/:afterpartyId`, ({ params }) => {
      const afterparty = afterpartyHistory.find(
        (item) => item.afterpartyId === Number(params.afterpartyId),
      );
      return afterparty === undefined
        ? HttpResponse.json(
            { code: 'AFTERPARTY_NOT_FOUND', message: '뒤풀이를 찾을 수 없습니다.' },
            { status: 404 },
          )
        : response(afterparty, schemas.zAdminAfterpartyResponse, 200);
    }),
    http.patch(
      `${normalizedBaseUrl}/api/admin/afterparties/:afterpartyId`,
      async ({ request, params }) => {
        const index = afterpartyHistory.findIndex(
          (item) => item.afterpartyId === Number(params.afterpartyId),
        );
        const current = afterpartyHistory[index];
        if (current === undefined) {
          return HttpResponse.json(
            { code: 'AFTERPARTY_NOT_FOUND', message: '뒤풀이를 찾을 수 없습니다.' },
            { status: 404 },
          );
        }
        if (current.state === 'ENDED') {
          return HttpResponse.json(
            { code: 'AFTERPARTY_EDIT_CLOSED', message: '시작한 뒤풀이는 수정할 수 없습니다.' },
            { status: 409 },
          );
        }
        const rawBody = await request.json();
        const requestBody =
          typeof rawBody === 'object' && rawBody !== null && !Array.isArray(rawBody)
            ? (rawBody as Record<string, unknown>)
            : {};
        // 응답 스키마가 UTC 형식만 허용하므로 offset 포함 입력을 UTC로 정규화해 저장한다.
        const parsedBody = schemas.zAfterpartyUpdateRequest.safeParse({
          ...requestBody,
          startsAt: normalizeMockDateForSchema(requestBody.startsAt),
          deadline: normalizeMockDateForSchema(requestBody.deadline),
        });
        if (!parsedBody.success) {
          return new HttpResponse('잘못된 뒤풀이 수정 요청입니다.', { status: 400 });
        }
        const { title, content, startsAt, deadline } = parsedBody.data;
        // 고정 데이터의 CRUD 상태만 갱신하며 실제 서버의 마감·재개 상태 계산은 재현하지 않는다.
        const updated: AdminAfterpartyResponse = {
          ...current,
          title,
          content,
          startsAt,
          startsAtDisplay: formatMockDateTime(startsAt),
          deadline,
          deadlineDisplay: formatMockDateTime(deadline),
        };
        afterpartyHistory[index] = updated;
        return response(updated, schemas.zAdminAfterpartyResponse, 200);
      },
    ),
    http.get(
      `${normalizedBaseUrl}/api/admin/afterparties/:afterpartyId/team-responses`,
      ({ params }) => {
        const afterpartyId = Number(params.afterpartyId);
        const groups = fixtures.adminAfterpartyGroups[afterpartyId];
        return groups === undefined
          ? HttpResponse.json(
              { code: 'AFTERPARTY_NOT_FOUND', message: '뒤풀이를 찾을 수 없습니다.' },
              { status: 404 },
            )
          : response({ afterpartyId, groups }, schemas.zAfterpartyGroupsResponse, 200);
      },
    ),
    http.get(
      `${normalizedBaseUrl}/api/admin/afterparties/:afterpartyId/recipients`,
      ({ request, params }) => {
        const afterpartyId = Number(params.afterpartyId);
        const allItems = fixtures.adminAfterpartyRecipients[afterpartyId];
        if (allItems === undefined) {
          return HttpResponse.json(
            { code: 'AFTERPARTY_NOT_FOUND', message: '뒤풀이를 찾을 수 없습니다.' },
            { status: 404 },
          );
        }
        const filter = new URL(request.url).searchParams.get('response');
        const items =
          filter === null || filter === 'ALL'
            ? allItems
            : allItems.filter((item) => item.response === filter);
        return response(
          { afterpartyId, totalCount: allItems.length, items, nextCursor: null },
          schemas.zAfterpartyRecipientsResponse,
          200,
        );
      },
    ),
    http.get(`${normalizedBaseUrl}/api/admin/generations/:generationId/members`, ({ request }) => {
      const params = new URL(request.url).searchParams;
      const name = params.get('name');
      const position = params.get('position');
      const teamId = params.get('teamId');
      const items = fixtures.adminMembers.items.filter((member) => {
        const requestedTeamName =
          teamId === null
            ? null
            : fixtures.adminMemberTeams.find((team) => String(team.teamId) === teamId)?.name;
        return (
          (name === null || member.name === name) &&
          (position === null || member.position === position) &&
          (teamId === null || member.teamName === requestedTeamName)
        );
      });
      return response({ items, nextCursor: null }, schemas.zAdminMemberListResponse, 200);
    }),
    http.get(`${normalizedBaseUrl}/api/admin/generations/:generationId/member-team-options`, () =>
      response(fixtures.adminMemberTeams, schemas.zTeamOptionsResponse, 200),
    ),
    http.get(`${normalizedBaseUrl}/api/admin/generations/:generationId/posts`, ({ request }) => {
      const type = new URL(request.url).searchParams.get('type');
      const items = type
        ? fixtures.adminPosts.items.filter((post) => post.type === type)
        : fixtures.adminPosts.items;
      return response(
        { totalPostCount: items.length, items, nextCursor: null },
        schemas.zAdminPostListResponse,
        200,
      );
    }),
    http.get(
      `${normalizedBaseUrl}/api/admin/generations/:generationId/posts/:postId`,
      ({ params }) => {
        const postId = Number(params.postId);
        // 기존 API 계약 테스트가 사용하는 대표 ID 1은 첫 공지 상세로 호환합니다.
        const post =
          fixtures.adminPostDetails[postId] ??
          (postId === 1 ? fixtures.adminPostDetails[101] : undefined);
        if (!post) {
          return HttpResponse.json(
            { code: 'POST_NOT_FOUND', message: '공지 정보를 찾을 수 없습니다.' },
            { status: 404 },
          );
        }
        return response(post, schemas.zAdminPostDetailResponse, 200);
      },
    ),
    http.get(`${normalizedBaseUrl}/api/admin/generations/:generationId/members/:memberId`, () =>
      response(fixtures.adminMemberDetail, schemas.zDetail1Response, 200),
    ),
    http.put(`${normalizedBaseUrl}/api/admin/generations/:generationId/members/:memberId`, () =>
      response(fixtures.adminMemberDetail, schemas.zCorrectResponse, 200),
    ),
    http.put(
      `${normalizedBaseUrl}/mock-uploads/gathering-thumbnail`,
      () => new HttpResponse(null, { status: 200 }),
    ),
    http.get(`${normalizedBaseUrl}/api/admin/generations/:generationId/teams`, () =>
      response(fixtures.adminTeams, schemas.zFindAllResponse, 200),
    ),
    http.get(
      `${normalizedBaseUrl}/api/admin/generations/:generationId/team-member-candidates`,
      ({ request }) => {
        const assigned = new URL(request.url).searchParams.get('assigned');
        const candidates =
          assigned === null
            ? fixtures.adminTeamMemberCandidates
            : fixtures.adminTeamMemberCandidates.filter(
                (candidate) => candidate.assigned === (assigned === 'true'),
              );
        return response(candidates, schemas.zCandidatesResponse, 200);
      },
    ),
    http.get(
      `${normalizedBaseUrl}/api/admin/generations/:generationId/teams/:teamId`,
      ({ params }) => {
        const team = fixtures.adminTeams.find(
          (candidate) => String(candidate.teamId) === params.teamId,
        );
        return team === undefined
          ? HttpResponse.json(
              { code: 'TEAM_NOT_FOUND', message: '팀을 찾을 수 없습니다.' },
              { status: 404 },
            )
          : response(team, schemas.zFindResponse, 200);
      },
    ),
    http.get(
      `${normalizedBaseUrl}/api/admin/generations/:generationId/sessions/:sessionId/attendance`,
      ({ params }) => {
        const sessionKey = `${String(params.generationId)}:${String(params.sessionId)}`;
        return response(getAttendance(sessionKey), schemas.zList10Response, 200);
      },
    ),
    http.patch(
      `${normalizedBaseUrl}/api/admin/generations/:generationId/sessions/:sessionId/attendance/:membershipId`,
      async ({ params, request }) => {
        let body: unknown;
        try {
          body = await request.json();
        } catch {
          return HttpResponse.json({ code: 'INVALID_ATTENDANCE_REQUEST' }, { status: 400 });
        }

        const parsedBody = schemas.zOverrideBody.safeParse(body);
        if (!parsedBody.success) {
          return HttpResponse.json({ code: 'INVALID_ATTENDANCE_REQUEST' }, { status: 400 });
        }

        const sessionKey = `${String(params.generationId)}:${String(params.sessionId)}`;
        const attendance = getAttendance(sessionKey);
        const member = attendance.items.find(
          (item) => String(item.membershipId) === params.membershipId,
        );
        if (member === undefined) {
          return HttpResponse.json({ code: 'MEMBERSHIP_NOT_FOUND' }, { status: 404 });
        }

        member.selectedStatuses = parsedBody.data.statuses;
        member.effectiveStatus = effectiveStatusForStatuses(parsedBody.data.statuses);
        member.status = statusForStatuses(parsedBody.data.statuses);
        member.scoreDelta = scoreDeltaForStatuses(parsedBody.data.statuses);
        return HttpResponse.json({}, { status: 200 });
      },
    ),
    ...factory.all({
      pick: {
        find: fakerResponse(generatedFaker.fakeFindResponse200, schemas.zFindResponse),
        update: fakerResponse(generatedFaker.fakeUpdateResponse200, schemas.zUpdateResponse),
        delete1: () => new HttpResponse(null, { status: 204 }),
        replaceMembers: fakerResponse(
          generatedFaker.fakeReplaceMembersResponse200,
          schemas.zReplaceMembersResponse,
        ),
        register1: fakerResponse(
          generatedFaker.fakeRegister1Response200,
          schemas.zRegister1Response,
        ),
        renew: fakerResponse(generatedFaker.fakeRenewResponse200, schemas.zRenewResponse),
        consumeHandoff: fakerResponse(
          generatedFaker.fakeConsumeHandoffResponse200,
          schemas.zConsumeHandoffResponse,
        ),
        authenticateKakao: fakerResponse(
          generatedFaker.fakeAuthenticateKakaoResponse200,
          schemas.zAuthenticateKakaoResponse,
        ),
        authenticateGoogle: fakerResponse(
          generatedFaker.fakeAuthenticateGoogleResponse200,
          schemas.zAuthenticateGoogleResponse,
        ),
        authenticateApple: fakerResponse(
          generatedFaker.fakeAuthenticateAppleResponse200,
          schemas.zAuthenticateAppleResponse,
        ),
        verify: fakerResponse(generatedFaker.fakeVerifyResponse200, schemas.zVerifyResponse),
        submit1: fakerResponse(generatedFaker.fakeSubmit1Response200, schemas.zSubmit1Response),
        reject: fakerResponse(generatedFaker.fakeRejectResponse200, schemas.zRejectResponse),
        approve: fakerResponse(generatedFaker.fakeApproveResponse200, schemas.zApproveResponse),
        findAll: fakerResponse(generatedFaker.fakeFindAllResponse200, schemas.zFindAllResponse),
        create4: fakerResponse(
          generatedFaker.fakeCreate4Response201,
          schemas.zCreate4Response,
          201,
        ),
        find2: fixedResponse(
          empty ? fixtures.emptySessions : fixtures.sessions,
          schemas.zSessionListResponse,
        ),
        create5: fakerResponse(
          generatedFaker.fakeCreate5Response201,
          schemas.zCreate5Response,
          201,
        ),
        get: fakerResponse(generatedFaker.fakeGetResponse200, schemas.zGetResponse),
        start: fakerResponse(generatedFaker.fakeStartResponse200, schemas.zStartResponse),
        reissue: fakerResponse(generatedFaker.fakeReissueResponse200, schemas.zReissueResponse),
        list1: fakerResponse(generatedFaker.fakeList1Response200, schemas.zList1Response),
        create6: fakerResponse(
          generatedFaker.fakeCreate6Response201,
          schemas.zCreate6Response,
          201,
        ),
        presign2: fakerResponse(generatedFaker.fakePresign2Response200, schemas.zPresign2Response),
        presignThumbnail: () =>
          response(
            {
              imageKey: 'gathering/thumbnails/mock',
              uploadUrl: `${normalizedBaseUrl}/mock-uploads/gathering-thumbnail`,
              signedHeaders: { 'Content-Type': 'image/png' },
              expiresAt: '2099-01-01T00:00:00Z',
            },
            schemas.zPresignThumbnailResponse,
            200,
          ),
        create8: async ({ request }) => {
          const body = schemas.zCreate8Body.safeParse(await request.json());
          if (!body.success) {
            return HttpResponse.json(
              { code: 'INVALID_GATHERING_REQUEST', message: '잘못된 소모임 요청입니다.' },
              { status: 400 },
            );
          }
          return response(
            { gatheringId: 4, participationTarget: body.data.participationTarget },
            schemas.zCreate8Response,
            201,
          );
        },
        detail6: ({ params }) => {
          const generation = fixtures.adminGenerationDetails.find(
            ({ generationId }) => String(generationId) === params.generationId,
          );
          return generation === undefined
            ? HttpResponse.json(
                { code: 'GENERATION_NOT_FOUND', message: '기수를 찾을 수 없습니다.' },
                { status: 404 },
              )
            : response(generation, schemas.zDetail6Response, 200);
        },
        login: fixedResponse(fixtures.staffLogin, schemas.zStaffLoginResponse),
        detail1: fixedResponse(fixtures.adminMemberDetail, schemas.zDetail1Response),
        detail2: fixedResponse(fixtures.adminPostDetails[101], schemas.zDetail2Response),
        update2: () => new HttpResponse(null, { status: 204 }),
        update4: fakerResponse(generatedFaker.fakeUpdate4Response200, schemas.zUpdate4Response),
        find6: fixedResponse(
          empty ? fixtures.emptyWeek : fixtures.currentWeek,
          schemas.zFind6Response,
        ),
        find9: fakerResponse(generatedFaker.fakeFind9Response200, schemas.zFind9Response),
        findPending: fakerResponse(
          generatedFaker.fakeFindPendingResponse200,
          schemas.zFindPendingResponse,
        ),
        findDetail: fakerResponse(
          generatedFaker.fakeFindDetailResponse200,
          schemas.zFindDetailResponse,
        ),
        findCandidates: fakerResponse(
          generatedFaker.fakeFindCandidatesResponse200,
          schemas.zFindCandidatesResponse,
        ),
        list3: ({ request }) => {
          const { searchParams } = new URL(request.url);
          const items = fixtures.adminGatherings.filter(({ title }) =>
            title.includes(searchParams.get('query') ?? ''),
          );
          const ended = items.filter(({ status }) => status === 'ENDED');
          const operating = items.filter(({ status }) => status !== 'ENDED');
          return response(
            {
              items: searchParams.get('tab') === 'ENDED' ? ended : operating,
              operatingCount: operating.length,
              endedCount: ended.length,
              nextCursor: null,
            },
            schemas.zAdminGatheringListResponse,
            200,
          );
        },
        read3: fixedResponse(
          fixtures.adminGatheringCertification,
          schemas.zAdminGatheringCertificationResponse,
        ),
        detail8: ({ params }) => {
          const { gatheringId, title, weeks } = fixtures.adminGatheringCertification;
          const week = weeks.find((item) => String(item.week) === params.weekNumber);
          if (week === undefined) {
            return HttpResponse.json(
              { code: 'INVALID_GATHERING_REQUEST', message: '잘못된 주차입니다.' },
              { status: 400 },
            );
          }
          const { post, week: weekNumber, startsAt, endsAt, status } = week;
          return response(
            {
              gatheringId,
              title,
              weekNumber,
              startsAt,
              endsAt,
              status,
              representativePost: post && { ...post, ...fixtures.adminGatheringPostContent },
            },
            schemas.zAdminGatheringCertificationDetailResponse,
            200,
          );
        },
        list8: fixedResponse(fixtures.adminGenerations, schemas.zAdminGenerationListResponse),
        candidates: fakerResponse(
          generatedFaker.fakeCandidatesResponse200,
          schemas.zCandidatesResponse,
        ),
        list10: fakerResponse(generatedFaker.fakeList10Response200, schemas.zList10Response),
        recipients1: fixedResponse(
          empty ? fixtures.emptyRecipients : fixtures.postRecipients,
          schemas.zRecipients1Response,
        ),
        revoke: () => new HttpResponse(null, { status: 204 }),
        delete2: () => new HttpResponse(null, { status: 204 }),
        logout: () => new HttpResponse(null, { status: 204 }),
      },
    }),
  ];
}

function formatMockDateTime(value: string) {
  return new Intl.DateTimeFormat('ko-KR', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Seoul',
  }).format(new Date(value));
}

function normalizeMockDateForSchema(value: unknown) {
  if (typeof value !== 'string' || value.endsWith('Z')) {
    return value;
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toISOString();
}

type MockInvitationRole = 'PLAYER' | 'OB' | 'COMPLETED_MEMBER' | 'DEFERRED' | 'STAFF';

function isMockInvitationRole(value: string): value is MockInvitationRole {
  return ['PLAYER', 'OB', 'COMPLETED_MEMBER', 'DEFERRED', 'STAFF'].includes(value);
}

function getMockRecipientCount(role: MockInvitationRole) {
  if (role === 'STAFF') {
    return 1;
  }
  if (role === 'PLAYER') {
    return 2;
  }
  return 0;
}

export function onUnhandledApiRequest(baseUrl: string) {
  const baseUrlObject = new URL(normalizeBaseUrl(baseUrl));
  const apiPath = `${baseUrlObject.pathname.replace(/\/+$/, '')}/api`;
  return async (request: Request) => {
    const url = new URL(request.url);
    if (
      url.origin === baseUrlObject.origin &&
      (url.pathname === apiPath || url.pathname.startsWith(`${apiPath}/`))
    ) {
      // MSW 2.15의 콜백 print.error는 출력만 하므로 실제 차단하는 공개 함수를 기다립니다.
      await onUnhandledRequest(request, 'error');
    }
  };
}
