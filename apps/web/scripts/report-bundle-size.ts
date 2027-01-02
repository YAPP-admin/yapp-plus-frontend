/** Vite 산출물만 읽어 정적·동적 JS 비용을 계산합니다. 브라우저의 실제 요청 순서는 추정하지 않습니다. */
import { execFileSync } from 'node:child_process';
import { readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { parseArgs } from 'node:util';
import { gzipSync } from 'node:zlib';
import { version as viteVersion } from 'vite';
import { z } from 'zod';

const ACTIVITIES = 'src/activities/activities.tsx';
const ENTRY = 'index.html';
const CHUNK = z.object({
  file: z.string().min(1),
  src: z.string().optional(),
  name: z.string().optional(),
  isEntry: z.boolean().optional(),
  isDynamicEntry: z.boolean().optional(),
  imports: z.array(z.string()).default([]),
  dynamicImports: z.array(z.string()).default([]),
});
const MANIFEST = z.record(z.string(), CHUNK);
const COUNT = z.int().nonnegative();
const SIZE = z.object({ gzipBytes: COUNT, fileCount: COUNT });
const REPORT = z.object({
  version: z.literal(1),
  commit: z.string().regex(/^[a-f0-9]{40}$/),
  profile: z.string().regex(/^[a-zA-Z0-9._-]+$/),
  tools: z
    .object({
      node: z.string().regex(/^[a-zA-Z0-9.+-]+$/),
      vite: z.string().regex(/^[a-zA-Z0-9.+-]+$/),
    })
    .optional(),
  staticEntry: SIZE,
  total: SIZE,
  entryGzipBytes: COUNT,
  activitiesGzipBytes: COUNT.nullable(),
  dynamicEntries: z.record(z.string(), SIZE),
});
type BundleReport = z.infer<typeof REPORT>;
type Chunk = z.infer<typeof CHUNK>;

function dynamicId(key: string, chunk: Chunk) {
  // Rolldown은 다른 청크도 정적으로 참조하는 동적 대상을 _이름-해시.js 키로만 남길 수 있습니다.
  if (chunk.src) {
    return chunk.src;
  }

  if (!key.startsWith('_')) {
    return key;
  }

  if (!chunk.name) {
    throw new Error(`동적 청크 이름 누락: ${key}`);
  }

  return chunk.name === 'activities' ? ACTIVITIES : `chunk:${chunk.name}`;
}

/** dist 내부의 JS를 파일당 한 번만 압축합니다. 필수 참조가 깨지면 부분 결과를 반환하지 않습니다. */
export function measureBundle(dist: string, commit: string, profile: string): BundleReport {
  const root = realpathSync(dist);
  function readOutput(file: string) {
    const path = realpathSync(resolve(root, file));

    if (!path.startsWith(`${root}${sep}`)) {
      throw new Error('빌드 출력 범위를 벗어난 경로입니다.');
    }

    return readFileSync(path);
  }

  const manifest = MANIFEST.parse(JSON.parse(readOutput('.vite/manifest.json').toString()));
  const chunks = new Map(Object.entries(manifest));
  const files = new Map<string, number>();
  const targets = new Set<string>();

  for (const [key, chunk] of chunks) {
    if (!/\.m?js$/.test(chunk.file)) {
      continue;
    }

    if (!files.has(chunk.file)) {
      files.set(chunk.file, gzipSync(readOutput(chunk.file)).length);
    }

    if (chunk.isDynamicEntry) {
      targets.add(key);
    }

    for (const target of chunk.dynamicImports) {
      targets.add(target);
    }

    for (const dependency of [...chunk.imports, ...chunk.dynamicImports]) {
      if (!chunks.has(dependency)) {
        throw new Error(`manifest 참조 누락: ${dependency}`);
      }
    }
  }

  function jsChunk(key: string) {
    const chunk = chunks.get(key);

    if (!chunk || !files.has(chunk.file)) {
      throw new Error(`JS 청크 누락: ${key}`);
    }

    return chunk;
  }

  function collectStaticFiles(start: string) {
    const visited = new Set([start]);
    const result = new Set<string>();

    for (const key of visited) {
      const chunk = jsChunk(key);
      result.add(chunk.file);

      for (const dependency of chunk.imports) {
        visited.add(dependency);
      }
    }

    return result;
  }

  function size(paths: Set<string>) {
    let gzipBytes = 0;

    for (const file of paths) {
      gzipBytes += files.get(file) ?? 0;
    }

    return { gzipBytes, fileCount: paths.size };
  }

  const entry = jsChunk(ENTRY);

  if (!entry.isEntry) {
    throw new Error('index.html이 진입점이 아닙니다.');
  }
  const initial = collectStaticFiles(ENTRY);
  const dynamicEntries = new Map<string, z.infer<typeof SIZE>>();
  let activitiesGzipBytes = null;

  for (const key of targets) {
    const chunk = jsChunk(key);
    const id = dynamicId(key, chunk);

    if (dynamicEntries.has(id)) {
      throw new Error(`동적 진입점 식별자 중복: ${id}`);
    }

    // 각 행은 동일한 정적 진입 상태를 출발점으로 삼습니다.
    const added = collectStaticFiles(key);

    for (const file of initial) {
      added.delete(file);
    }
    dynamicEntries.set(id, size(added));

    if (id === ACTIVITIES) {
      activitiesGzipBytes = files.get(chunk.file);
    }
  }

  return REPORT.parse({
    version: 1,
    commit,
    profile,
    tools: { node: process.versions.node, vite: viteVersion },
    staticEntry: size(initial),
    total: size(new Set(files.keys())),
    entryGzipBytes: files.get(entry.file),
    activitiesGzipBytes,
    dynamicEntries: Object.fromEntries(dynamicEntries),
  });
}

function kb(bytes: number | null | undefined) {
  return bytes == null ? '—' : `${(bytes / 1000).toFixed(2)} kB`;
}

function signed(value: number, decimals = 0) {
  return (value > 0 ? '+' : '') + value.toFixed(decimals);
}

function change(current: number, base: number) {
  const delta = current - base;

  if (delta === 0) {
    return '0.00 kB';
  }
  const icon = delta > 0 ? '🔴 ' : '🟢 ';

  return `${icon}${signed(delta / 1000, 2)} kB`;
}

function sizeRow(label: string, current: number | null, base?: number | null) {
  const delta = current != null && base != null ? change(current, base) : '—';
  const rate = current != null && base ? `${signed(((current - base) / base) * 100, 2)}%` : '—';

  return `| ${label} | ${kb(base)} | ${kb(current)} | ${delta} | ${rate} |`;
}

function countRow(label: string, current: number, base?: number) {
  return `| ${label} | ${base ?? '—'} | ${current} | ${base == null ? '—' : signed(current - base)} | — |`;
}

function dynamicTable(current: BundleReport, base?: BundleReport) {
  const before = new Map(Object.entries(base?.dynamicEntries ?? {}));
  const after = new Map(Object.entries(current.dynamicEntries));
  const keys = [...new Set([...after.keys(), ...before.keys()])];

  if (!keys.length) {
    return ['동적 진입점 없음'];
  }
  keys.sort(
    (a, b) =>
      (after.get(b)?.gzipBytes ?? -1) - (after.get(a)?.gzipBytes ?? -1) || a.localeCompare(b),
  );
  const rows = [
    '| 동적 진입점 | 기준 gzip | 현재 gzip | 증감 | 현재 파일 수 |',
    '|---|---:|---:|---:|---:|',
  ];

  for (const key of keys) {
    const prev = before.get(key);
    const next = after.get(key);
    let delta = '—';

    if (next && prev) {
      delta = change(next.gzipBytes, prev.gzipBytes);
    } else if (base) {
      delta = next ? '신규' : '제거';
    }
    const label = key.replace(/[|`<>\r\n]/g, '_');
    rows.push(
      `| \`${label}\` | ${kb(prev?.gzipBytes)} | ${kb(next?.gzipBytes)} | ${delta} | ${next?.fileCount ?? '—'} |`,
    );
  }
  rows.push(
    '',
    '> 정적 진입 후 추가되는 JS입니다. 여러 행이 같은 파일을 포함할 수 있어 합산하지 않습니다.',
  );

  return keys.length > 10
    ? ['<details><summary>전체 진입점 보기</summary>', '', ...rows, '', '</details>']
    : rows;
}

const header = ['| 측정 항목 | 기준 | 현재 | 증감 | 증감률 |', '|---|---:|---:|---:|---:|'];

/** 기준 기록의 유효성과 빌드 구분을 검사해 댓글과 상세 보고서에 같은 비교표를 사용합니다. */
export function renderBundleReport(
  current: BundleReport,
  baseline?: unknown,
  expectedCommit?: string,
) {
  const result = REPORT.safeParse(baseline);
  const base = result.success && result.data.profile === current.profile ? result.data : undefined;
  let note = '';

  if (baseline === undefined) {
    note = '기준 기록이 없어 현재 값만 표시합니다.';
  } else if (!result.success) {
    note = '기준 기록이 손상되었거나 버전이 다릅니다.';
  } else if (!base) {
    note = '빌드 구분이 달라 비교를 생략했습니다.';
  } else if (expectedCommit && base.commit !== expectedCommit) {
    note = '같은 빌드 구분의 최근 main 기록을 대체 기준으로 사용했습니다.';
  }
  const overview = [
    '## 회원 웹 번들 크기',
    '',
    `현재 \`${current.commit}\` · 기준 \`${base?.commit ?? '—'}\` · \`${current.profile}\` · gzip`,
    `Node 현재 ${current.tools?.node ?? '—'} / 기준 ${base?.tools?.node ?? '—'} · Vite 현재 ${current.tools?.vite ?? '—'} / 기준 ${base?.tools?.vite ?? '—'}`,
    note,
    '',
    ...header,
    sizeRow('정적 진입 JS', current.staticEntry.gzipBytes, base?.staticEntry.gzipBytes),
    sizeRow('전체 JS', current.total.gzipBytes, base?.total.gzipBytes),
    countRow('정적 진입 파일 수', current.staticEntry.fileCount, base?.staticEntry.fileCount),
    countRow('전체 JS 파일 수', current.total.fileCount, base?.total.fileCount),
  ].join('\n');
  const summary = [
    overview,
    '',
    '### 동적 진입점별 추가 비용',
    '',
    ...dynamicTable(current, base),
    '',
    '### 개별 청크',
    '',
    ...header,
    sizeRow('Entry JS', current.entryGzipBytes, base?.entryGzipBytes),
    sizeRow('Activities JS', current.activitiesGzipBytes, base?.activitiesGzipBytes),
    '',
    current.activitiesGzipBytes === null ? '공통 Activities 동적 청크가 생성되지 않았습니다.' : '',
  ].join('\n');

  return { overview, summary };
}

/** 상세 요약만 필요한 호출자에게 기존 Markdown 형식을 제공합니다. */
export function renderSummary(current: BundleReport, baseline?: unknown, expectedCommit?: string) {
  return renderBundleReport(current, baseline, expectedCommit).summary;
}

function main() {
  const { values } = parseArgs({
    options: {
      commit: { type: 'string' },
      profile: { type: 'string', default: 'local' },
      baseline: { type: 'string' },
      'base-commit': { type: 'string' },
      output: { type: 'string' },
      overview: { type: 'string' },
    },
  });
  const commit =
    values.commit ?? execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  const report = measureBundle(join(import.meta.dirname, '../dist'), commit, values.profile);
  let baseline: unknown;

  if (values.baseline) {
    try {
      baseline = JSON.parse(readFileSync(values.baseline, 'utf8'));
    } catch {
      baseline = null;
    }
  }
  const { overview, summary } = renderBundleReport(report, baseline, values['base-commit']);
  process.stdout.write(summary);

  if (values.overview) {
    writeFileSync(values.overview, overview);
  }

  if (values.output) {
    writeFileSync(values.output, JSON.stringify(report));
  }
}

if (import.meta.main) {
  main();
}
