import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

let dataDir;

beforeEach(() => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'verifdjib-test-'));
  process.env.VERIFDJIB_DATA_DIR = dataDir;
});

afterEach(() => {
  delete process.env.VERIFDJIB_DATA_DIR;
  fs.rmSync(dataDir, { recursive: true, force: true });
});

test('un signalement isole reste en attente', async () => {
  const { addReport, listReports } = await import(`../lib/store.js?t=${Date.now()}1`);
  await addReport({ numero: '77000001', motif: 'test', reporterHash: 'r1' });
  const reports = await listReports();
  assert.equal(reports.length, 1);
  assert.equal(reports[0].statut, 'en_attente');
});

test('plusieurs signalements distincts passent a verifier sans etre auto-confirmes', async () => {
  const { addReport, listReports } = await import(`../lib/store.js?t=${Date.now()}2`);
  await addReport({ numero: '77000002', motif: 'test', reporterHash: 'r1' });
  await addReport({ numero: '77000002', motif: 'test', reporterHash: 'r2' });
  await addReport({ numero: '77000002', motif: 'test', reporterHash: 'r3' });
  const reports = await listReports();
  const pourCeNumero = reports.filter((r) => r.numero === '77000002');
  assert.ok(pourCeNumero.some((r) => r.statut === 'a_verifier'));
  assert.ok(!pourCeNumero.some((r) => r.statut === 'confirme'));
});

test('un meme signaleur ne compte qu une fois pour le seuil', async () => {
  const { addReport, listReports } = await import(`../lib/store.js?t=${Date.now()}3`);
  await addReport({ numero: '77000003', motif: 'test', reporterHash: 'r1' });
  await addReport({ numero: '77000003', motif: 'test', reporterHash: 'r1' });
  await addReport({ numero: '77000003', motif: 'test', reporterHash: 'r1' });
  const reports = await listReports();
  const pourCeNumero = reports.filter((r) => r.numero === '77000003');
  assert.ok(!pourCeNumero.some((r) => r.statut === 'a_verifier'));
});

test('seul un moderateur peut confirmer un numero, qui apparait alors dans le blocklist', async () => {
  const { addReport, updateReportStatus, getConfirmedNumbers } = await import(`../lib/store.js?t=${Date.now()}4`);
  await addReport({ numero: '77000004', motif: 'test', reporterHash: 'r1' });
  let confirmed = await getConfirmedNumbers();
  assert.ok(!confirmed.includes('77000004'));
  await updateReportStatus('77000004', 'confirme', 'moderateur-test');
  confirmed = await getConfirmedNumbers();
  assert.ok(confirmed.includes('77000004'));
});

test('des signalements concurrents ne s ecrasent pas (ecriture serialisee)', async () => {
  const { addReport, listReports } = await import(`../lib/store.js?t=${Date.now()}6`);
  await Promise.all(
    Array.from({ length: 10 }, (_, i) =>
      addReport({ numero: '77000006', motif: `test ${i}`, reporterHash: `r${i}` })
    )
  );
  const reports = await listReports();
  assert.equal(reports.length, 10, `attendu 10 signalements, obtenu ${reports.length}`);
});

test('les actions de moderation sont journalisees', async () => {
  const { addReport, updateReportStatus, listAudit } = await import(`../lib/store.js?t=${Date.now()}5`);
  await addReport({ numero: '77000005', motif: 'test', reporterHash: 'r1' });
  await updateReportStatus('77000005', 'confirme', 'moderateur-test');
  const audit = await listAudit();
  assert.ok(audit.some((entry) => entry.numero === '77000005' && entry.action === 'confirme'));
});

test('un agent cree peut ensuite etre retrouve par son nom d utilisateur', async () => {
  const { createAgent, findAgentByUsername } = await import(`../lib/store.js?t=${Date.now()}7`);
  await createAgent({ username: 'fatouma', passwordHash: 'hash-fictif' });
  const agent = await findAgentByUsername('fatouma');
  assert.ok(agent);
  assert.equal(agent.username, 'fatouma');
  assert.equal(agent.passwordHash, 'hash-fictif');
});

test('aucun agent trouve pour un nom d utilisateur inconnu', async () => {
  const { findAgentByUsername } = await import(`../lib/store.js?t=${Date.now()}8`);
  const agent = await findAgentByUsername('personne-ici');
  assert.equal(agent, null);
});

test('la creation d un agent avec un nom deja pris est refusee', async () => {
  const { createAgent } = await import(`../lib/store.js?t=${Date.now()}9`);
  await createAgent({ username: 'ahmed', passwordHash: 'hash-1' });
  await assert.rejects(() => createAgent({ username: 'ahmed', passwordHash: 'hash-2' }));
});

test('une session valide retrouve l agent qui la possede', async () => {
  const { createAgent, createSession, findValidSession } = await import(`../lib/store.js?t=${Date.now()}10`);
  const agent = await createAgent({ username: 'kadija', passwordHash: 'hash-fictif' });
  const expiresAt = new Date(Date.now() + 60_000).toISOString();
  await createSession({ token: 'jeton-test', agentId: agent.id, expiresAt });
  const session = await findValidSession('jeton-test');
  assert.ok(session);
  assert.equal(session.username, 'kadija');
});

test('une session expiree n est plus valide', async () => {
  const { createAgent, createSession, findValidSession } = await import(`../lib/store.js?t=${Date.now()}11`);
  const agent = await createAgent({ username: 'moussa', passwordHash: 'hash-fictif' });
  const expiresAt = new Date(Date.now() - 60_000).toISOString();
  await createSession({ token: 'jeton-expire', agentId: agent.id, expiresAt });
  const session = await findValidSession('jeton-expire');
  assert.equal(session, null);
});

test('une session supprimee (deconnexion) n est plus valide', async () => {
  const { createAgent, createSession, deleteSession, findValidSession } = await import(
    `../lib/store.js?t=${Date.now()}12`
  );
  const agent = await createAgent({ username: 'warda', passwordHash: 'hash-fictif' });
  const expiresAt = new Date(Date.now() + 60_000).toISOString();
  await createSession({ token: 'jeton-a-supprimer', agentId: agent.id, expiresAt });
  await deleteSession('jeton-a-supprimer');
  const session = await findValidSession('jeton-a-supprimer');
  assert.equal(session, null);
});

test('la liste des agents ne renvoie jamais les mots de passe haches', async () => {
  const { createAgent, listAgents } = await import(`../lib/store.js?t=${Date.now()}13`);
  await createAgent({ username: 'idriss', passwordHash: 'hash-secret' });
  const agents = await listAgents();
  assert.ok(agents.some((a) => a.username === 'idriss'));
  for (const agent of agents) {
    assert.equal(agent.passwordHash, undefined);
  }
});
