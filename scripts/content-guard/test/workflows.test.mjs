import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = (name) =>
  readFileSync(new URL(`../../../.github/workflows/${name}`, import.meta.url), 'utf8');
const guard = read('content-guard.yml');
const ci = read('ci.yml');

test('content-guard runs on a six hour schedule', () => {
  assert.match(guard, /cron:\s*'0 \*\/6 \* \* \*'/);
});

test('content-guard workflow has read-only permissions', () => {
  assert.doesNotMatch(guard, /:\s*write\b/);
  assert.match(guard, /contents: read/);
});

test('content-guard never uses pull_request_target', () => {
  assert.doesNotMatch(guard, /pull_request_target/);
});

// Splits a workflow into its "- name/uses" steps so each step can be inspected alone.
const steps = (text) => text.split(/\n(?=\s+- (?:name|uses|run):)/);

for (const [label, text] of [
  ['content-guard.yml', guard],
  ['ci.yml', ci],
]) {
  test(`${label}: GUARD_TERMS only appears in steps that run the guard`, () => {
    for (const step of steps(text).filter((s) => s.includes('GUARD_TERMS'))) {
      assert.match(step, /content-guard\/src\/cli\.mjs|pnpm run test:cov/, step);
      assert.match(
        step,
        /\n\s+env:\n(?:\s+\w+:.*\n)*?\s+GUARD_TERMS: \$\{\{ secrets\.GUARD_TERMS \}\}/,
      );
    }
  });
}

test('ci verify runs the history scan after gitleaks', () => {
  assert.ok(ci.indexOf('gitleaks-action') < ci.indexOf('cli.mjs --history'));
});

test('ci.yml reruns on a base change but ignores plain title or body edits', () => {
  assert.match(ci, /types: \[opened, synchronize, reopened, edited\]/);
  const guardCondition = "if: github.event.action != 'edited' || github.event.changes.base != null";
  assert.equal(ci.split(guardCondition).length - 1, 2, 'verify and docker must both be guarded');
  assert.match(ci, /group: ci-\$\{\{ github\.ref \}\}-\$\{\{ github\.event\.action == 'edited'/);
});

test('ci.yml and pr-policy.yml run for pull requests on any base branch', () => {
  for (const yml of [ci, read('pr-policy.yml')]) {
    const block = yml.split('pull_request:')[1].split(/\n {2}\S/)[0];
    assert.doesNotMatch(block, /branches:/);
  }
});
