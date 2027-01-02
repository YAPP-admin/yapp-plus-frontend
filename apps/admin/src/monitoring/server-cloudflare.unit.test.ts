/** Nitro와 Worker SDK 사이에서 요청·옵션 보존 및 수집 장애의 격리를 확인합니다. */
import type { CloudflareOptions } from '@sentry/cloudflare';
import { beforeEach, expect, it, vi } from 'vitest';
import { wrapCloudflareHandler } from './server-cloudflare';

type Entry = Parameters<typeof wrapCloudflareHandler>[0];
type SdkFetch = (
  request: Request,
  env: Record<string, unknown>,
  context: object,
) => Promise<Response>;
type Wrap = (options: () => CloudflareOptions, handler: { fetch: SdkFetch }) => { fetch: SdkFetch };
const sdk = vi.hoisted(() => ({ wrap: vi.fn<Wrap>() }));
vi.mock('@sentry/cloudflare', () => ({ withSentry: sdk.wrap }));

beforeEach(() => {
  sdk.wrap.mockReset();
  sdk.wrap.mockImplementation((_options, handler) => handler);
});

function createRequest() {
  const request = new Request('https://admin.invalid/login');
  const env = { SENTRY_ENABLED: 'true' };
  const context = { waitUntil: vi.fn<(promise: Promise<unknown>) => void>() };
  Object.defineProperty(request, 'runtime', { value: { cloudflare: { env, context } } });

  return { request, env, context };
}

it('Nitro 바인딩과 실행 컨텍스트를 SDK에 전달하고 Start 옵션을 유지한다', async () => {
  const { request, env, context } = createRequest();
  const response = new Response('ok');
  const entry = { fetch: vi.fn<Entry['fetch']>().mockResolvedValue(response) };
  const options = vi.fn<() => CloudflareOptions>(() => ({ enabled: true }));
  const sdkFetch = vi.fn<SdkFetch>();
  sdk.wrap.mockImplementation((_options, handler) => {
    sdkFetch.mockImplementation(handler.fetch);

    return { fetch: sdkFetch };
  });
  const opts = { context: { nonce: 'test-nonce' }, inlineCss: false };
  expect(await wrapCloudflareHandler(entry, options).fetch(request, opts)).toBe(response);
  expect(options).toHaveBeenCalledWith(env);
  expect(sdkFetch).toHaveBeenCalledWith(request, env, context);
  expect(entry.fetch).toHaveBeenCalledWith(request, opts);
});

it('Nitro 컨텍스트가 없으면 SDK를 시작하지 않고 기존 요청을 처리한다', async () => {
  const entry = { fetch: vi.fn<Entry['fetch']>().mockResolvedValue(new Response('ok')) };
  await wrapCloudflareHandler(entry, () => ({ enabled: true })).fetch(
    new Request('https://admin.invalid'),
  );
  expect(sdk.wrap).not.toHaveBeenCalled();
  expect(entry.fetch).toHaveBeenCalledTimes(1);
});

it.each(['config', 'sdk'])('%s 초기화가 실패해도 요청을 한 번 처리한다', async (failure) => {
  const { request } = createRequest();
  const entry = { fetch: vi.fn<Entry['fetch']>().mockResolvedValue(new Response('ok')) };
  const options = () => {
    if (failure === 'config') {
      throw new Error('config');
    }

    return { enabled: true };
  };

  if (failure === 'sdk') {
    sdk.wrap.mockImplementation(() => {
      throw new Error('wrapper setup');
    });
  }
  expect((await wrapCloudflareHandler(entry, options).fetch(request)).status).toBe(200);
  expect(entry.fetch).toHaveBeenCalledTimes(1);
});

it('앱에서 발생한 오류를 재시도하거나 수집 실패로 삼키지 않는다', async () => {
  const { request } = createRequest();
  const failure = new Error('application');
  const entry = { fetch: vi.fn<Entry['fetch']>().mockRejectedValue(failure) };
  await expect(wrapCloudflareHandler(entry, () => ({ enabled: true })).fetch(request)).rejects.toBe(
    failure,
  );
  expect(entry.fetch).toHaveBeenCalledTimes(1);
});

it('명시적 비활성 설정에서는 Worker SDK도 초기화하지 않는다', async () => {
  const { request } = createRequest();
  const entry = { fetch: vi.fn<Entry['fetch']>().mockResolvedValue(new Response('ok')) };
  await wrapCloudflareHandler(entry, () => ({ enabled: false })).fetch(request);
  expect(sdk.wrap).not.toHaveBeenCalled();
  expect(entry.fetch).toHaveBeenCalledTimes(1);
});
