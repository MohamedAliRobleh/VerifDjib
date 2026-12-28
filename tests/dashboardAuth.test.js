import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

let dataDir;
const ancienneCle = process.env.DASHBOARD_KEY;

beforeEach(() => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'verifdjib-test-'));
  process.env.VERIFDJIB_DATA_DIR = dataDir;
  process.env.DASHBOARD_KEY = 'cle-admin-test';
});

afterEach(() => {
  delete process.env.VERIFDJIB_DATA_DIR;
  process.env.DASHBOARD_KEY = ancienneCle;
  fs.rmSync(dataDir, { recursive: true, force: true });
});

test('refuse l acces sans cle ni jeton de session', async () => {
  const { resolveDashboardIdentity } = await import(`../lib/dashboardAuth.js?t=${Date.now()}1`);
  const identite = await resolveDashboardIdentity({ headers: {} });
  assert.equal(identite.authenticated, false);
});

test('la cle DASHBOARD_KEY donne un acces admin, sans identite de moderateur', async () => {
  const { resolveDashboardIdentity } = await import(`../lib/dashboardAuth.js?t=${Date.now()}2`);
  const identite = await resolveDashboardIdentity({ headers: { 'x-dashboard-key': 'cle-admin-test' } });
  assert.equal(identite.authenticated, true);
  assert.equal(identite.isAdmin, true);
  assert.equal(identite.moderator, null);
});

test('un jeton de session valide donne acces avec l identite reelle de l agent', async () => {
  const { createAgent, createSession } = await import(`../lib/store.js?t=${Date.now()}3`);
  const { resolveDashboardIdentity } = await import(`../lib/dashboardAuth.js?t=${Date.now()}3`);
  const agent = await createAgent({ username: 'hodan', passwordHash: 'hash-fictif' });
  await createSession({
    token: 'jeton-valide',
    agentId: agent.id,
    expiresAt: new Date(Date.now() + 60_000).toISOString()
  });
  const identite = await resolveDashboardIdentity({ headers: { 'x-session-token': 'jeton-valide' } });
  assert.equal(identite.authenticated, true);
  assert.equal(identite.isAdmin, false);
  assert.equal(identite.moderator, 'hodan');
});

test('un jeton de session invalide refuse l acces, meme si une cle admin existe par ailleurs', async () => {
  const { resolveDashboardIdentity } = await import(`../lib/dashboardAuth.js?t=${Date.now()}4`);
  const identite = await resolveDashboardIdentity({ headers: { 'x-session-token': 'jeton-invente' } });
  assert.equal(identite.authenticated, false);
});
