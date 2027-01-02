import { defineConfig } from '@hey-api/openapi-ts';

const input = process.env.OPENAPI_INPUT;
const mockCount = {
  fakerPath: ['number', 'int'] as const,
  defaultArgs: { min: 0, max: 100 },
};

if (!input) {
  throw new Error(
    'OPENAPI_INPUT is required. Set it to an OpenAPI document URL or file path before running pnpm --filter @yapp-plus/api generate.',
  );
}

export default defineConfig({
  input,
  output: {
    path: 'src/generated',
    postProcess: ['oxfmt'],
  },
  plugins: [
    {
      name: '@hey-api/client-ky',
      runtimeConfigPath: './src/runtime-config',
      includeInEntry: true,
    },
    '@hey-api/typescript',
    {
      name: 'zod',
      includeInEntry: true,
      compatibilityVersion: 4,
      $resolvers: {
        number: (context) => {
          if (context.schema.type !== 'integer' || context.schema.format !== 'int64') {
            return undefined;
          }
          // JSON 숫자는 bigint가 아니므로 안전한 정수로 검사하며 명세의 범위 제약을 유지한다.
          const numeric = { ...context, schema: { ...context.schema, format: undefined } };
          const constant = numeric.nodes.const(numeric);
          if (constant) {
            return constant;
          }
          numeric.chain.current = numeric.nodes.base(numeric);
          numeric.chain.current = numeric.nodes.min(numeric) ?? numeric.chain.current;
          numeric.chain.current = numeric.nodes.max(numeric) ?? numeric.chain.current;
          return numeric.chain.current;
        },
      },
    },
    {
      name: '@hey-api/sdk',
      transformer: false,
      validator: { request: false, response: 'zod' },
    },
    {
      name: '@tanstack/react-query',
      includeInEntry: true,
      mutationKeys: true,
    },
    {
      name: '@faker-js/faker',
      compatibilityVersion: 10,
      includeInEntry: false,
      requests: false,
      locale: 'en',
      // 0.99.0은 int32 형식만으로 정수 범위를 제한하지 않아 응답 필드의 생성 범위를 지정합니다.
      nameRules: {
        number: {
          totalMemberCount: mockCount,
          totalCount: mockCount,
          presentCount: mockCount,
          absentCount: mockCount,
          undecidedCount: mockCount,
          allCount: mockCount,
          regularCount: mockCount,
          teamCount: mockCount,
          week: { fakerPath: ['number', 'int'], defaultArgs: { min: 1, max: 14 } },
          weekNumber: { fakerPath: ['number', 'int'], defaultArgs: { min: 1, max: 14 } },
          generationNumber: { fakerPath: ['number', 'int'], defaultArgs: { min: 1, max: 100 } },
          displayOrder: { fakerPath: ['number', 'int'], defaultArgs: { min: 0, max: 10 } },
          scoreDelta: { fakerPath: ['number', 'int'], defaultArgs: { min: -10, max: 0 } },
          code: { fakerPath: ['number', 'int'], defaultArgs: { min: 1000, max: 9999 } },
        },
      },
    },
    {
      name: 'msw',
      includeInEntry: false,
      baseUrl: 0,
      // 기본 source로 명세 예제를 사용하고, 응답을 만들 수 없으면 501로 처리합니다.
      responseFallback: 'error',
    },
  ],
});
