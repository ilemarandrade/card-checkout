import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const toml = readFileSync(new URL('../../../.gitleaks.toml', import.meta.url), 'utf8');
const rules = [...toml.matchAll(/^regex\s*=\s*'''(.+?)'''/gm)].map((match) => new RegExp(match[1]));

// Fake keys are assembled at runtime so no key-shaped literal exists in the repository.
const fakeKeys = [
  'pub' + '_test_' + 'a'.repeat(24),
  'prv' + '_test_' + 'B1'.repeat(12),
  'stagtest' + '_events_' + 'c'.repeat(24),
  'prodtest' + '_integrity_' + 'D2'.repeat(12),
];
const harmless = ['public_url', 'price_events_count', 'my_integrity_check', 'pub_x_short'];

test('there are two custom rules', () => {
  assert.equal(rules.length, 2);
});

test('the rules detect each fake provider key', () => {
  for (const key of fakeKeys) {
    assert.ok(
      rules.some((rule) => rule.test(key)),
      `a rule should match ${key.slice(0, 8)}…`,
    );
  }
});

test('the rules ignore harmless identifiers', () => {
  for (const text of harmless) {
    assert.ok(!rules.some((rule) => rule.test(text)), `no rule should match ${text}`);
  }
});
