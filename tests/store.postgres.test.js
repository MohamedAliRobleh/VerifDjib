import { test, before, afterEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { neon } from '@neondatabase/serverless';

// Ces tests exercent la vraie base Neon provisionnee (voir CLAUDE.md / scripts/migrate-db.js).
// Ils ne tournent que si DATABASE_URL est present (npm run test:db), jamais dans `npm test`
// par defaut : npm test doit rester vert sans acces reseau ni identifiants.
const skip = process.env.DATABASE_URL ? false : 'DATABASE_URL non defini (reserve a npm run test:db)';

const PREFIX = 'test-pg-';
let store;
let sql;

before(async () => {
  if (skip) return;
  store = await import(`../lib/store.js?t=${Date.now()}`);
  sql = neon(process.env.DATABASE_URL);
});

afterEach(async () => {
  if (skip) return;
  await sql`DELETE FROM signalements WHERE numero LIKE ${PREFIX + '%'}`;
  await sql`DELETE FROM audit WHERE numero LIKE ${PREFIX + '%'}`;
});

after(async () => {
  if (skip) return;
  await sql`DELETE FROM signalements WHERE numero LIKE ${PREFIX + '%'}`;
  await sql`DELETE FROM audit WHERE numero LIKE ${PREFIX + '%'}`;
});

test('un signalement isole reste en attente (Postgres)', { skip }, async () => {
  const numero = PREFIX + '1';
  await store.addReport({ numero, motif: 'test', reporterHash: 'r1' });
  const reports = (await store.listReports()).filter((r) => r.numero === numero);
  assert.equal(reports.length, 1);
  assert.equal(reports[0].statut, 'en_attente');
});

test('plusieurs signaleurs distincts font passer a verifier (Postgres)', { skip }, async () => {
  const numero = PREFIX + '2';
  await store.addReport({ numero, motif: 'test', reporterHash: 'r1' });
  await store.addReport({ numero, motif: 'test', reporterHash: 'r2' });
  await store.addReport({ numero, motif: 'test', reporterHash: 'r3' });
  const reports = (await store.listReports()).filter((r) => r.numero === numero);
  assert.ok(reports.some((r) => r.statut === 'a_verifier'));
  assert.ok(!reports.some((r) => r.statut === 'confirme'));
});

test('un meme signaleur ne compte qu une fois pour le seuil (Postgres)', { skip }, async () => {
  const numero = PREFIX + '3';
  await store.addReport({ numero, motif: 'test', reporterHash: 'r1' });
  await store.addReport({ numero, motif: 'test', reporterHash: 'r1' });
  await store.addReport({ numero, motif: 'test', reporterHash: 'r1' });
  const reports = (await store.listReports()).filter((r) => r.numero === numero);
  assert.ok(!reports.some((r) => r.statut === 'a_verifier'));
});

test('un moderateur confirme un numero qui apparait dans le blocklist (Postgres)', { skip }, async () => {
  const numero = PREFIX + '4';
  await store.addReport({ numero, motif: 'test', reporterHash: 'r1' });
  let confirmed = await store.getConfirmedNumbers();
  assert.ok(!confirmed.includes(numero));
  await store.updateReportStatus(numero, 'confirme', 'moderateur-test');
  confirmed = await store.getConfirmedNumbers();
  assert.ok(confirmed.includes(numero));
});

test('la moderation est journalisee avec le bon horodatage (Postgres)', { skip }, async () => {
  const numero = PREFIX + '5';
  await store.addReport({ numero, motif: 'test', reporterHash: 'r1' });
  await store.updateReportStatus(numero, 'rejete', 'moderateur-test');
  const audit = (await store.listAudit()).filter((entry) => entry.numero === numero);
  assert.ok(audit.some((entry) => entry.action === 'rejete' && entry.moderator === 'moderateur-test'));
  assert.ok(audit.every((entry) => !Number.isNaN(Date.parse(entry.timestamp))));
});

test('des signalements concurrents ne s ecrasent pas (Postgres)', { skip }, async () => {
  const numero = PREFIX + '6';
  await Promise.all(
    Array.from({ length: 10 }, (_, i) =>
      store.addReport({ numero, motif: `test ${i}`, reporterHash: `r${i}` })
    )
  );
  const reports = (await store.listReports()).filter((r) => r.numero === numero);
  assert.equal(reports.length, 10, `attendu 10 signalements, obtenu ${reports.length}`);
});

test('mettre a jour un numero inconnu echoue proprement (Postgres)', { skip }, async () => {
  await assert.rejects(() => store.updateReportStatus(PREFIX + 'inconnu', 'confirme', 'moderateur-test'));
});
