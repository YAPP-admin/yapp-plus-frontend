/** 실제 workflow 셸을 가짜 배포 CLI로 실행해 게시 순서와 비밀 전달 경계를 검증합니다. */
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { z } from 'zod';

const root = resolve(import.meta.dirname, '../../..');
const folders: string[] = [];
const workflowSchema = z.object({
  jobs: z.record(
    z.string(),
    z.object({
      steps: z.array(z.object({ name: z.string(), run: z.string().optional() })).default([]),
    }),
  ),
});
function runDelivery(workflow: string, step: string, variant: string, failure = '') {
  const source = workflowSchema.parse(
    parse(readFileSync(join(root, '.github/workflows', workflow), 'utf8')),
  );
  const script = Object.values(source.jobs)
    .flatMap((job) => job.steps)
    .find(({ name }) => name === step)?.run;
  if (!script) {
    throw new Error('검증할 배포 단계가 없습니다.');
  }
  const folder = mkdtempSync(join(tmpdir(), 'sentry-delivery-'));
  folders.push(folder);
  const app = join(folder, 'apps/mobile');
  const bin = join(folder, 'bin');
  mkdirSync(app, { recursive: true });
  mkdirSync(bin);
  mkdirSync(join(folder, '.github/templates'), { recursive: true });
  for (const template of ['mobile-dev.env.tmpl', 'mobile-production.env.tmpl']) {
    copyFileSync(
      join(root, '.github/templates', template),
      join(folder, '.github/templates', template),
    );
  }
  const mock = `#!/bin/bash
set -eu
if [[ "$0" == */doppler ]]; then
  shift
  secrets='' mount='' template=''
  while [ "$1" != -- ]; do
    case "$1" in
      --only-secrets) secrets="$2"; shift 2;;
      --mount) mount="$2"; shift 2;;
      --mount-template) template="$2"; shift 2;;
      *) shift;;
    esac
  done
  shift
  if [ "$secrets" = SENTRY_AUTH_TOKEN ]; then
    export SENTRY_AUTH_TOKEN=upload-fixture
  else
    [ "$FAILURE" != missing ] || exit 22
    : > "$mount"
    while IFS= read -r line; do
      if [[ "$line" =~ ^([A-Z_]+)=\\{\\{tojson[[:space:]]\\.([A-Z_]+)\\}\\}$ ]]; then
        key="\${BASH_REMATCH[1]}"; field="\${BASH_REMATCH[2]}"
        printf '%s="%s"\\n' "$key" "\${!field}" >> "$mount"
      elif [[ "$line" =~ ^[A-Z_]+= ]]; then
        printf '%s\\n' "$line" >> "$mount"
      fi
    done < "$template"
    export DOPPLER_CLI_SECRETS_PATH="$mount"
    unset EXPO_PUBLIC_SENTRY_DSN
  fi
  exec "$@"
fi
if [[ "$1" == --env-file=* ]]; then
  set -a; source "\${1#--env-file=}"; set +a; shift
fi
shift
case "$1" in
  env:push) phase=sync;;
  build) phase=build;;
  export) phase=export; mkdir -p dist; echo "$EXPO_PUBLIC_SENTRY_GIT_SHA" > dist/bundle;;
  update) phase=publish;;
  dist) phase=upload;;
  *) exit 29;;
esac
bundle=''
if [ -f dist/bundle ]; then bundle=$(cat dist/bundle); fi
printf '%s|%s|%s|%s|%s|%s|%s\\n' "$phase" "$APP_VARIANT" "$EXPO_PUBLIC_SENTRY_DSN" "\${SENTRY_AUTH_TOKEN:-}" "\${DOPPLER_TOKEN:-}" "$bundle" "$*" >> "$RECORD"
[ "$FAILURE" != "$phase" ] || exit 23
`;
  for (const name of ['doppler', 'node']) {
    writeFileSync(join(bin, name), mock, { mode: 0o755 });
  }
  const record = join(folder, 'record');
  writeFileSync(record, '');
  const result = spawnSync('bash', ['-e', '-u', '-c', script], {
    cwd: app,
    env: {
      ...process.env,
      PATH: `${bin}:${process.env.PATH}`,
      RECORD: record,
      FAILURE: failure,
      RUNNER_TEMP: folder,
      DOPPLER_TOKEN: 'doppler-fixture',
      SENTRY_AUTH_TOKEN: '',
      EXPO_PUBLIC_SENTRY_DSN: `https://fixture@${variant}.invalid/1`,
      EXPO_PUBLIC_SENTRY_GIT_SHA: 'source-sha',
      SOURCE_SHA: 'source-sha',
      APP_VARIANT: variant,
      PROFILE: variant === 'dev' ? 'testflight-dev' : 'testflight',
      EAS_CLI_ENTRY: 'eas-fixture',
      GITHUB_RUN_ID: '1',
      GITHUB_RUN_ATTEMPT: '1',
      API_BASE_URL: 'https://api.invalid',
      MOBILE_WEB_URL: 'https://web.invalid',
      GOOGLE_IOS_CLIENT_ID: 'ios-fixture',
      GOOGLE_WEB_CLIENT_ID: 'web-fixture',
    },
    encoding: 'utf8',
  });
  return {
    status: result.status,
    stderr: result.stderr,
    rows: readFileSync(record, 'utf8')
      .trim()
      .split('\n')
      .filter(Boolean)
      .map((line) => line.split('|')),
  };
}
afterEach(() => {
  for (const folder of folders.splice(0)) {
    rmSync(folder, { recursive: true, force: true });
  }
});

describe('모바일 배포의 업로드 경계', () => {
  it.each([
    ['dev', 'mobile-dev-update.yml', 'Publish Dev update', 'dev', 'preview'],
    ['production', 'mobile-delivery.yml', 'Publish Production update', 'testflight', 'production'],
  ])(
    '%s OTA는 같은 번들을 업로드한 후 해당 환경에 게시한다',
    (variant, workflow, step, channel, environment) => {
      const result = runDelivery(workflow, step, variant);
      expect(result.stderr).toBe('');
      expect(result.status).toBe(0);
      expect(result.rows.map(([phase]) => phase)).toEqual(['sync', 'export', 'upload', 'publish']);
      for (const [phase, appVariant, dsn, token, doppler] of result.rows) {
        expect(appVariant).toBe(variant);
        expect(dsn).toBe(`https://fixture@${variant}.invalid/1`);
        expect(token).toBe(phase === 'upload' ? 'upload-fixture' : '');
        expect(doppler).toBe('');
      }
      const upload = result.rows[2];
      const publish = result.rows[3];
      expect(upload?.[5]).toBe('source-sha');
      expect(publish?.[5]).toBe(upload?.[5]);
      expect(publish?.[6]).toContain(
        `--skip-bundler --input-dir dist --platform ios --channel ${channel} --environment ${environment}`,
      );
    },
  );
  it.each(['dev', 'production'])('%s OTA 업로드 실패·공개 설정 누락은 게시를 막는다', (variant) => {
    for (const failure of ['upload', 'missing']) {
      const result = runDelivery(
        variant === 'dev' ? 'mobile-dev-update.yml' : 'mobile-delivery.yml',
        variant === 'dev' ? 'Publish Dev update' : 'Publish Production update',
        variant,
        failure,
      );
      expect(result.status).not.toBe(0);
      expect(result.rows.some(([phase]) => phase === 'publish')).toBe(false);
    }
  });
  it.each(['dev', 'production'])('%s IPA는 공개 동기화에 토큰을 전달하지 않는다', (variant) => {
    const result = runDelivery('mobile-manual.yml', 'Build local IPA', variant);
    expect(result.status).toBe(0);
    expect(result.rows.map(([phase]) => phase)).toEqual(['sync', 'build']);
    expect(result.rows[0]?.[3]).toBe('');
    expect(result.rows[1]?.[3]).toBe('upload-fixture');
    expect(result.rows[1]?.[4]).toBe('');
  });
});
