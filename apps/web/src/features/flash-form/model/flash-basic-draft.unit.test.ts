/** 기본 정보 스키마의 필수 조건과 복원한 초안의 길이 경계를 검증합니다. */
import { expect, it } from 'vitest';
import { flashBasicDraftSchema } from './flash-basic-draft';

const VALID = { title: '한강 러닝', body: '같이 뛰어요', photo: { src: '/running.jpg' } };

it('공백만 입력한 필드와 사진 누락의 오류를 해당 필드에 반환한다', () => {
  const result = flashBasicDraftSchema.safeParse({ title: '   ', body: ' \n ', photo: null });
  expect(result.error?.issues.map(({ path, message }) => [path[0], message])).toEqual([
    ['title', '번개 이름을 입력해 주세요.'],
    ['body', '내용을 입력해 주세요.'],
    ['photo', '대표 사진을 추가해 주세요.'],
  ]);
  expect(flashBasicDraftSchema.safeParse({ ...VALID, photo: { src: '' } }).success).toBe(false);
});

it.each([
  ['title', 30],
  ['body', 300],
] as const)('%s의 %i자 제한을 표시 글자 단위로 검증하고 원문을 보존한다', (field, limit) => {
  const text = '가'.repeat(limit - 1);
  const validate = (value: string) => flashBasicDraftSchema.safeParse({ ...VALID, [field]: value });
  expect(validate(text).success).toBe(true);
  expect(validate(`${text}👩‍💻`).data?.[field]).toBe(`${text}👩‍💻`);
  const issue = validate(`${text}👩‍💻나`).error?.issues[0];
  expect(issue?.path).toEqual([field]);
  expect(issue?.message).toContain(`${limit}자`);
});
