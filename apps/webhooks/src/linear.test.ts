// 공식 SDK와 HTTP 경계에서 이벤트 범위·표시 제한·저장 순서를 검증합니다.
import { createHmac } from 'node:crypto';

import { describe, expect, it, vi } from 'vitest';

import { toLinearDiscordMessage } from './discord';
import { app } from './index';
import { linearMessageSchema } from './linear-message';

const SECRET = 'local-test-secret';
const issue = {
  identifier: 'YAPP-123',
  title: '출석 오류',
  priority: 2,
  state: { name: 'Triage' },
  assignee: { name: '시험 담당자' },
  description: '확인 필요',
};
const base = {
  type: 'Issue',
  action: 'create',
  data: issue,
  url: 'https://linear.app/example/issue/YAPP-123',
  createdAt: '2026-12-09T00:00:00Z',
  actor: { name: '시험 작성자', email: 'test@example.invalid' },
};

function request(payload: unknown, secret = SECRET) {
  const body = JSON.stringify(payload, null, 2);
  return new Request('https://example.invalid/webhooks/linear', {
    method: 'POST',
    body,
    headers: {
      'content-type': 'application/json',
      'linear-signature': createHmac('sha256', secret).update(body).digest('hex'),
    },
  });
}
async function receive(overrides: Record<string, unknown> = {}) {
  const send = vi.fn<(body: unknown) => Promise<void>>().mockResolvedValue(undefined);
  const response = await app.fetch(
    request({ ...base, webhookTimestamp: Date.now(), ...overrides }),
    { WEBHOOKS_LINEAR_SIGNING_SECRET: SECRET, ALERT_QUEUE: { send } },
  );
  return { response, send, message: () => linearMessageSchema.parse(send.mock.calls[0]?.[0]) };
}

describe('Linear 수신과 표시', () => {
  it.each(['create', 'update', 'remove'])('이슈 %s를 저장한다', async (action) => {
    const { response, send, message } = await receive({ action });
    expect(response.status).toBe(200);
    expect(send).toHaveBeenCalledOnce();
    expect(message()).toMatchObject({
      source: 'linear',
      version: 1,
      kind: action,
      title: 'YAPP-123 · 출석 오류',
    });
    expect(JSON.stringify(message())).not.toContain('test@example.invalid');
  });

  it('설명은 생성 때만 300자까지 저장하고 선택 정보는 생략할 수 있다', async () => {
    for (const length of [299, 300, 301]) {
      const result = await receive({
        data: { ...issue, description: '가'.repeat(length), assignee: null },
      });
      expect(result.message().preview?.length).toBe(Math.min(length, 300));
      expect(result.message().fields).not.toContainEqual(
        expect.objectContaining({ name: '담당자' }),
      );
    }
    const update = await receive({
      action: 'update',
      data: { ...issue, description: '비공개 본문' },
      updatedFrom: { description: '이전 본문' },
    });
    expect(update.message().fields).toEqual([{ name: '설명', value: '변경' }]);
    expect(JSON.stringify(update.message())).not.toContain('본문');
  });

  it('중요 변경 5개와 초과 개수를 표시하고 UUID를 노출하지 않는다', async () => {
    const uuid = '123e4567-e89b-42d3-a456-426614174000';
    const result = await receive({
      action: 'update',
      data: { ...issue, dueDate: '2026-12-12' },
      updatedFrom: {
        description: '이전',
        labels: [],
        title: '오류',
        dueDate: '2026-12-10',
        priority: 3,
        assigneeId: uuid,
        stateId: uuid,
      },
    });
    expect(result.message().fields.map((field) => field.name)).toEqual([
      '상태',
      '담당자',
      '우선순위',
      '일정',
      '제목',
    ]);
    expect(result.message().extraChanges).toBe(2);
    expect(result.message().fields[2]?.value).toBe('보통 → 높음');
    expect(JSON.stringify(result.message())).not.toContain(uuid);
    const discord = toLinearDiscordMessage(result.message());
    expect(discord.allowed_mentions).toEqual({ parse: [] });
    expect(JSON.stringify(discord)).toContain('외 2개 변경');
  });

  it('표시용 상태 이름이 있을 때 이전과 이후를 연결한다', async () => {
    const result = await receive({ action: 'update', updatedFrom: { state: { name: 'Backlog' } } });
    expect(result.message().fields).toEqual([{ name: '상태', value: 'Backlog → Triage' }]);
  });

  it('새 이슈 댓글만 500자까지 저장하고 제목이 없으면 링크의 식별자를 사용한다', async () => {
    const child = await receive({
      type: 'Comment',
      actor: null,
      data: {
        body: '확인했습니다',
        issue: { identifier: issue.identifier, title: issue.title },
        user: { name: '시험 댓글 작성자', email: 'hidden@example.invalid' },
      },
    });
    expect(child.message()).toMatchObject({
      title: 'YAPP-123 · 출석 오류',
      author: '시험 댓글 작성자',
    });
    expect(JSON.stringify(child.message())).not.toContain('hidden@example.invalid');
    for (const length of [499, 500, 501]) {
      const result = await receive({
        type: 'Comment',
        data: { issueId: 'issue-id', body: '나'.repeat(length) },
        actor: null,
      });
      expect(result.message().kind).toBe('comment');
      expect(result.message().title).toBe('YAPP-123');
      expect(result.message().preview?.length).toBe(Math.min(length, 500));
      expect(result.message().author).toBeUndefined();
    }
  });

  it.each([
    { type: 'Comment', action: 'update' },
    { type: 'Comment', action: 'remove' },
    { type: 'Comment', data: { body: '프로젝트 댓글', issueId: null } },
    { type: 'Project' },
  ])('제외 이벤트는 저장하지 않는다: %j', async (overrides) => {
    const result = await receive(overrides);
    expect(result.response.status).toBe(200);
    expect(result.send).not.toHaveBeenCalled();
  });

  it.each([
    { webhookTimestamp: Date.now() - 120_000 },
    { webhookTimestamp: 'invalid' },
    { data: { ...issue, title: 42 } },
    { url: 'https://evil.example/issue/YAPP-123' },
    { data: { ...issue, priority: 9 } },
  ])('잘못된 입력은 400이며 저장하지 않는다: %j', async (overrides) => {
    const result = await receive(overrides);
    expect(result.response.status).toBe(400);
    expect(result.send).not.toHaveBeenCalled();
  });

  it('긴 표시 정보는 제한하고 본문의 이메일·UUID·이미지 링크는 유지한다', async () => {
    const issueText =
      'test@example.invalid 123e4567-e89b-42d3-a456-426614174000 ![증빙](https://example.invalid/photo.png)';
    const result = await receive({
      data: {
        ...issue,
        title: '😀'.repeat(1000),
        description: issueText,
      },
      actor: { name: '나'.repeat(2000) },
    });
    const discord = toLinearDiscordMessage(result.message());
    expect(discord.embeds[0]?.description).toBe(issueText);
    expect(JSON.stringify(discord).length).toBeLessThan(6000);
    expect(discord.embeds[0]?.title?.length).toBeLessThanOrEqual(256);
    expect(discord.embeds[0]?.title?.endsWith('\uD83D…')).toBe(false);
  });

  it('서명 오류·설정 누락·큐 실패를 구분하고 저장 완료 전에 성공하지 않는다', async () => {
    const payload = { ...base, webhookTimestamp: Date.now() };
    const send = vi.fn<() => Promise<void>>();
    const env = { WEBHOOKS_LINEAR_SIGNING_SECRET: SECRET, ALERT_QUEUE: { send } };
    expect((await app.fetch(request(payload, 'wrong'), env)).status).toBe(400);
    expect(send).not.toHaveBeenCalled();
    expect((await app.fetch(request(payload), {})).status).toBe(503);
    send.mockRejectedValueOnce(new Error('queue-failed'));
    expect((await app.fetch(request(payload), env)).status).toBe(503);
    let complete: (() => void) | undefined;
    send.mockReturnValueOnce(
      new Promise<void>((resolve) => {
        complete = resolve;
      }),
    );
    let finished = false;
    const response = Promise.resolve(app.fetch(request(payload), env)).then((value) => {
      finished = true;
      return value;
    });
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(2));
    expect(finished).toBe(false);
    complete?.();
    expect((await response).status).toBe(200);
    expect((await app.request('/webhooks/linear', { method: 'GET' }, env)).status).toBe(405);
  });
});
