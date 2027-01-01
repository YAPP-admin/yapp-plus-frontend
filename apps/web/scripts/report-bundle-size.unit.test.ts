/** 임시 Vite 산출물로 그래프 집계와 커밋 간 비교를 검증합니다. */
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { measureBundle, renderBundleReport, renderSummary } from './report-bundle-size';

const SHA = 'a'.repeat(40);
const ENTRY = { file: 'entry.js', isEntry: true };
const ACTIVITIES = 'src/activities/activities.tsx';
let dist: string;

beforeEach(() => {
  dist = mkdtempSync(join(tmpdir(), 'web-report-'));
  mkdirSync(join(dist, '.vite'));
});

afterEach(() => {
  rmSync(dist, { recursive: true, force: true });
});

function measure(manifest: Record<string, unknown>, files = ['entry.js']) {
  writeFileSync(join(dist, '.vite/manifest.json'), JSON.stringify(manifest));

  for (const file of files) {
    writeFileSync(join(dist, file), file);
  }

  return measureBundle(dist, SHA, 'local');
}

function size(...files: string[]) {
  const gzipBytes = files.reduce((sum, file) => sum + gzipSync(file).length, 0);

  return { gzipBytes, fileCount: files.length };
}

it('진입 JS만 있는 첫 실행은 현재 값만 표시하고 비교를 생략한다', () => {
  const report = measure({ 'index.html': ENTRY });
  expect(report.total).toEqual(size('entry.js'));
  expect(report.staticEntry).toEqual(report.total);
  expect(report.dynamicEntries).toEqual({});
  expect(report.activitiesGzipBytes).toBeNull();
  expect(renderSummary(report)).toContain('기준 기록이 없어');
});

it('정적 순환·다이아몬드·출력 파일 별칭을 한 번만 세고 CSS와 복사 파일을 제외한다', () => {
  const report = measure(
    {
      'index.html': { ...ENTRY, imports: ['a', 'b', 'alias'] },
      a: { file: 'a.js', imports: ['shared'] },
      b: { file: 'b.js', imports: ['shared'] },
      alias: { file: 'b.js' },
      shared: { file: 'shared.js', imports: ['a'] },
      css: { file: 'styles.css' },
    },
    ['entry.js', 'a.js', 'b.js', 'shared.js', 'mockServiceWorker.js'],
  );
  expect(report.staticEntry).toEqual(size('entry.js', 'a.js', 'b.js', 'shared.js'));
  expect(report.total).toEqual(report.staticEntry);
});

it('해시 키만 있는 공통 Activities와 중첩 진입점을 정적 진입 기준으로 각각 측정한다', () => {
  function build(hash: string) {
    const shared = `_activities-${hash}.js`;

    return measure(
      {
        'index.html': { ...ENTRY, dynamicImports: [shared, 'sheets'] },
        [shared]: { file: 'activities.js', name: 'activities', imports: ['index.html', 'viewer'] },
        sheets: { file: 'sheets.js', imports: [shared], dynamicImports: ['detail'] },
        detail: { file: 'detail.js', imports: ['viewer'] },
        viewer: { file: 'viewer.js', imports: ['index.html'] },
      },
      ['entry.js', 'activities.js', 'sheets.js', 'detail.js', 'viewer.js'],
    );
  }
  const report = build('abc');
  expect(report.dynamicEntries).toEqual({
    [ACTIVITIES]: size('activities.js', 'viewer.js'),
    sheets: size('sheets.js', 'activities.js', 'viewer.js'),
    detail: size('detail.js', 'viewer.js'),
  });
  expect(report.activitiesGzipBytes).toBe(size('activities.js').gzipBytes);
  expect(report.total.fileCount).toBe(5);
  const summary = renderSummary(build('def'), report);
  expect(summary).toContain('0.00 kB | 0.00%');
  expect(summary).not.toMatch(/신규|제거/);
});

it('추가 비용이 큰 순서로 표시하고 진입점이 10개를 넘으면 표를 접는다', () => {
  const report = measure({ 'index.html': ENTRY });
  const dynamicEntries = Object.fromEntries(
    Array.from({ length: 11 }, (_, i) => [`pages/${i}.tsx`, { fileCount: 1, gzipBytes: i * 100 }]),
  );
  const summary = renderSummary({ ...report, dynamicEntries });
  expect(summary).toContain('<details>');
  expect(summary.indexOf('pages/10.tsx')).toBeLessThan(summary.indexOf('pages/9.tsx'));
  expect(summary).not.toContain('신규');
});

it('공통 모듈이 분리되면 기존 행은 제거하고 새 진입점을 각각 표시한다', () => {
  const before = measure(
    {
      'index.html': ENTRY,
      [ACTIVITIES]: { file: 'activities.js', isDynamicEntry: true },
    },
    ['entry.js', 'activities.js'],
  );
  const after = measure(
    {
      'index.html': { ...ENTRY, dynamicImports: ['home', 'login', 'home'] },
      home: { file: 'home.js' },
      login: { file: 'login.js' },
    },
    ['entry.js', 'home.js', 'login.js'],
  );
  expect(after.activitiesGzipBytes).toBeNull();
  expect(after.total.fileCount).toBe(3);
  const summary = renderSummary(after, before);
  expect(summary.match(/신규/g)).toHaveLength(2);
  expect(summary).toContain('제거');
  expect(summary).toContain('공통 Activities 동적 청크가 생성되지 않았습니다.');
});

it.each([
  ['진입점 누락', {}, 'JS 청크 누락'],
  ['진입점 표시 오류', { 'index.html': { file: 'entry.js' } }, '진입점이 아닙니다'],
  ['잘못된 manifest', { 'index.html': { ...ENTRY, imports: 42 } }, 'imports'],
  ['정적 참조 누락', { 'index.html': { ...ENTRY, imports: ['missing'] } }, '참조 누락'],
  ['동적 참조 누락', { 'index.html': { ...ENTRY, dynamicImports: ['missing'] } }, '참조 누락'],
  ['JS 파일 누락', { 'index.html': ENTRY, missing: { file: 'missing.js' } }, 'missing.js'],
] as const)('%s 시 부분 측정값을 반환하지 않는다', (_, manifest, reason) => {
  expect(() => measure(manifest)).toThrow(reason);
});

it('심볼릭 링크로 dist 밖을 참조하는 파일을 거부한다', () => {
  symlinkSync(import.meta.filename, join(dist, 'outside.js'));
  expect(() => measure({ 'index.html': { ...ENTRY, file: 'outside.js' } })).toThrow('출력 범위');
});

it('손상된 기준이나 다른 프로필은 비교하지 않고 현재 값은 유지한다', () => {
  const report = measure({ 'index.html': ENTRY });

  for (const invalid of [{ version: 2 }, { commit: 'bad' }, { entryGzipBytes: -1 }]) {
    expect(renderSummary(report, { ...report, ...invalid })).toContain('손상');
  }
  const summary = renderSummary(report, { ...report, profile: 'fork' });
  expect(summary).toContain('빌드 구분이 달라');
  expect(summary).toContain('| 전체 JS 파일 수 | — | 1 |');
});

it('대체 기준과 증감 부호를 표시하고 반올림 전 byte로 증감률을 계산한다', () => {
  const report = measure({ 'index.html': ENTRY });
  const before = { ...report, entryGzipBytes: 1001, activitiesGzipBytes: 2000 };
  const after = { ...report, entryGzipBytes: 1100, activitiesGzipBytes: 1500 };
  const summary = renderSummary(after, before, 'b'.repeat(40));
  expect(summary).toContain('대체 기준');
  expect(summary).toContain('+0.10 kB | +9.89%');
  expect(summary).toContain('-0.50 kB | -25.00%');
  expect(renderSummary(after, { ...before, entryGzipBytes: 0 })).toContain('+1.10 kB | — |');
});

it('빌드 도구 버전이 달라도 비교하고 현재와 기준 버전을 함께 표시한다', () => {
  const report = measure({ 'index.html': ENTRY });
  const before = { ...report, tools: { node: '24.0.0', vite: '8.0.0' } };
  const summary = renderSummary(report, before);

  expect(summary).toContain(`Node 현재 ${report.tools?.node} / 기준 24.0.0`);
  expect(summary).toContain(`Vite 현재 ${report.tools?.vite} / 기준 8.0.0`);
  expect(summary).toContain('0.00 kB | 0.00%');
});

it('댓글은 기준 커밋과 크기·파일 수만 상세 보고서와 공유한다', () => {
  const current = measure({ 'index.html': ENTRY });
  const base = { ...current, commit: 'b'.repeat(40), total: { fileCount: 3, gzipBytes: 1000 } };
  const { overview, summary } = renderBundleReport(current, base, SHA);
  expect(summary.startsWith(overview)).toBe(true);
  expect(overview).toContain(base.commit);
  expect(overview).toContain('대체 기준');
  expect(overview).toContain('| 전체 JS 파일 수 | 3 | 1 | -2 |');
  expect(overview).toMatch(/전체 JS .*🟢 -[0-9.]+ kB .*-[0-9.]+%/);
  expect(overview).not.toContain('동적 진입점');
  expect(renderBundleReport(current).overview).toContain('기준 기록이 없어');
});
