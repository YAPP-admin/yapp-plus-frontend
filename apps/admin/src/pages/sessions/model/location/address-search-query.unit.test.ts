/** 주소 검색 캐시 키와 실제 요청 조건의 일치를 검증합니다. */
import { QueryClient } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';
import { searchAddresses } from './juso-search';
import { addressSearchQueryOptions } from './address-search-query';

vi.mock('./juso-search', () => ({ searchAddresses: vi.fn<typeof searchAddresses>() }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

it('검색 조건이 변경되어도 생성된 캐시 키와 요청 조건이 일치한다', async () => {
  vi.stubEnv('VITE_JUSO_SEARCH_KEY', 'test-key=');
  vi.mocked(searchAddresses).mockResolvedValue({ status: 'service-error', code: 'E0001' });
  const conditions = { keyword: '서울', page: 1 };
  const options = addressSearchQueryOptions(conditions);
  conditions.keyword = '부산';
  conditions.page = 2;
  const client = new QueryClient();

  await client.fetchQuery(options);

  expect(options.queryKey).toEqual(['admin', 'address-search', '서울', 1]);
  expect(searchAddresses).toHaveBeenCalledWith({
    keyword: '서울',
    page: 1,
    approvalKey: 'test-key=',
  });
  client.clear();
});
