import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  PLACEHOLDER,
  renderCoverage,
  renderEndpoints,
  renderEr,
  renderProgress,
} from '../src/generators.mjs';

const issue = (number, state, milestone, labels = []) => ({
  number,
  title: `t${number}`,
  state,
  milestone: milestone ? { title: milestone } : null,
  labels: labels.map((name) => ({ name })),
});

test('renderProgress groups by milestone and counts closed issues', () => {
  const out = renderProgress([
    issue(1, 'CLOSED', 'S0 Fundación'),
    issue(2, 'OPEN', 'S0 Fundación'),
    issue(3, 'OPEN', 'S1 Catálogo', ['claude:pr-open']),
    issue(4, 'OPEN', null),
  ]);
  assert.match(out, /1\/3 issues cerradas/);
  assert.match(out, /\| S0 Fundación \| 🔵 \| `█████░░░░░` 1\/2 \|/);
  assert.match(out, /\| S1 Catálogo \| 🔵 \| `░░░░░░░░░░` 0\/1 \|/);
  assert.match(out, /\| S2 · por definir \| 🚧 \| `░░░░░░░░░░` 0\/0 \|/);
});

test('renderProgress marks a fully closed stage with ✅', () => {
  assert.match(renderProgress([issue(1, 'CLOSED', 'S0 Fundación')]), /\| S0 Fundación \| ✅ \|/);
});

test('renderProgress shows 0/0 without issues', () => {
  assert.match(renderProgress([]), /0\/0 issues cerradas/);
});

const summary = (pct) => ({
  total: Object.fromEntries(
    ['lines', 'branches', 'functions', 'statements'].map((key) => [key, { pct }]),
  ),
});

test('renderCoverage marks a metric below 85 with ❌', () => {
  const out = renderCoverage({ api: summary(84.5), web: summary(90) });
  assert.match(out, /\| API \| 84.5 % ❌/);
  assert.match(out, /\| Web \| 90 % ✅/);
});

test('renderCoverage shows the coming-soon placeholder when a workspace has no summary', () => {
  const out = renderCoverage({ web: summary(90) });
  assert.match(out, new RegExp(`\\| API \\| ${PLACEHOLDER}`));
  assert.match(renderCoverage(), new RegExp(`\\| Web \\| ${PLACEHOLDER}`));
});

test('renderEndpoints lists method, path and summary sorted by path', () => {
  const out = renderEndpoints({
    paths: {
      '/api/transactions': { post: { summary: 'Crea | paga' } },
      '/api/health': { get: { summary: 'Salud' }, parameters: [] },
    },
  });
  const lines = out.split('\n');
  assert.equal(lines[2], '| `GET` | `/api/health` | Salud |');
  assert.equal(lines[3], '| `POST` | `/api/transactions` | Crea \\| paga |');
});

test('renderEndpoints returns the placeholder for null and tolerates no paths', () => {
  assert.equal(renderEndpoints(null), PLACEHOLDER);
  assert.equal(renderEndpoints({}).split('\n').length, 2);
});

const schema = `
generator client { provider = "prisma-client-js" }
model Product {
  id    String @id
  name  String @unique
  items Order[]
}
model Order {
  id        String   @id
  // comment
  productId String
  note      String?
  product   Product  @relation(fields: [productId], references: [id])
  coupon    Coupon?  @relation(fields: [couponId], references: [id])
  couponId  String?
  @@index([productId])
}
model Coupon {
  id String @id
}
`;

const typedSchema = `
enum Status {
  OPEN
  DONE
}
model Product {
  id   String @id @default(uuid()) @db.Uuid
  name String @unique @db.VarChar(120)
}
model Order {
  id        String   @id @db.Uuid
  productId String   @db.Uuid
  note      String?
  status    Status   @default(OPEN)
  createdAt DateTime @default(now())
  product   Product  @relation(fields: [productId], references: [id])
  @@index([status, createdAt])
}
`;

test('renderEr writes one table per model with PostgreSQL types, nulls, keys and references', () => {
  const out = renderEr(typedSchema);
  assert.match(
    out,
    /#### Product\n\n\| Columna \| Tipo \| Nulo \| Clave \| Por defecto \| Referencia \|/,
  );
  assert.match(out, /\| `id` \| uuid \| no \| PK \| `uuid\(\)` \| {2}\|/);
  assert.match(out, /\| `name` \| varchar\(120\) \| no \| UK \| {2}\| {2}\|/);
  assert.match(out, /\| `productId` \| uuid \| no \| FK \| {2}\| → Product\.id \|/);
  assert.match(out, /\| `note` \| text \| sí \|/);
  assert.match(out, /\| `status` \| enum Status \| no \| {2}\| `OPEN` \| {2}\|/);
  assert.match(out, /\| `createdAt` \| timestamp\(3\) \| no \| {2}\| `now\(\)` \|/);
  assert.doesNotMatch(out, /\| `product` \|/);
});

test('renderEr lists the indexes and the enum values', () => {
  const out = renderEr(typedSchema);
  assert.match(out, /Índices:\n\n- `@@index\(\[status, createdAt\]\)`/);
  assert.match(
    out,
    /#### Enums\n\n\| Enum \| Valores \|\n\| --- \| --- \|\n\| `Status` \| `OPEN`, `DONE` \|/,
  );
});

test('renderEr marks a unique FK as FK, UK', () => {
  const oneToOne = `
model User {
  id String @id
}
model Profile {
  id     String @id
  userId String @unique
  user   User   @relation(fields: [userId], references: [id])
}
`;
  assert.match(renderEr(oneToOne), /\| `userId` \| text \| no \| FK, UK \| {2}\| → User\.id \|/);
});

test('renderEr returns the placeholder for null', () => {
  assert.equal(renderEr(null), PLACEHOLDER);
});

test('renderEr throws naming the model when a line is not understood', () => {
  assert.throws(() => renderEr('model Broken {\n  ???\n}'), /modelo Broken/);
});
