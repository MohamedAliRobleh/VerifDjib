import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { neon } from '@neondatabase/serverless';

const REPORTS_FILE = 'reports.json';
const AUDIT_FILE = 'audit.json';
const AGENTS_FILE = 'agents.json';
const SESSIONS_FILE = 'sessions.json';

// Seuil de signalements distincts avant escalade vers la moderation humaine.
// Jamais de confirmation automatique : un moderateur doit valider (lib/auth.js).
const CONFIRM_THRESHOLD = 3;

function dataDir() {
  return process.env.VERIFDJIB_DATA_DIR || path.join(process.cwd(), '.data');
}

function usesPostgres() {
  return Boolean(process.env.DATABASE_URL);
}

function sql() {
  return neon(process.env.DATABASE_URL);
}

// ---------------------------------------------------------------------------
// Backend fichier local : utilise uniquement quand DATABASE_URL n'est pas
// defini (dev sans base provisionnee, ou tests). Jamais en production.
// ---------------------------------------------------------------------------

async function readLocalFile(name, fallback) {
  try {
    const content = await fs.readFile(path.join(dataDir(), name), 'utf-8');
    return JSON.parse(content);
  } catch (err) {
    if (err.code === 'ENOENT') return fallback;
    throw err;
  }
}

async function writeLocalFile(name, data) {
  await fs.mkdir(dataDir(), { recursive: true });
  await fs.writeFile(path.join(dataDir(), name), JSON.stringify(data, null, 2));
}

// Serialise les cycles lecture-modification-ecriture : sans ce verrou, deux
// signalements simultanes peuvent lire le meme fichier avant que l'un des deux
// n'ecrive, et le second ecrase alors le premier. Protege contre la perte de
// donnees au sein d'un meme processus ; limite de ce backend de secours, non
// utilise avec Postgres (voir plus bas).
let writeLock = Promise.resolve();
function withLock(task) {
  const run = writeLock.then(task, task);
  writeLock = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

async function addReportLocal({ numero, motif, reporterHash }) {
  return withLock(async () => {
    const reports = await readLocalFile(REPORTS_FILE, []);
    const report = {
      id: crypto.randomUUID(),
      numero,
      motif: motif || '',
      reporterHash,
      statut: 'en_attente',
      createdAt: new Date().toISOString()
    };
    reports.push(report);

    const distinctReporters = new Set(
      reports.filter((r) => r.numero === numero).map((r) => r.reporterHash)
    );
    if (distinctReporters.size >= CONFIRM_THRESHOLD) {
      for (const r of reports) {
        if (r.numero === numero && r.statut === 'en_attente') {
          r.statut = 'a_verifier';
        }
      }
    }

    await writeLocalFile(REPORTS_FILE, reports);
    return report;
  });
}

async function listReportsLocal() {
  return readLocalFile(REPORTS_FILE, []);
}

async function updateReportStatusLocal(numero, status, moderator) {
  return withLock(async () => {
    const reports = await readLocalFile(REPORTS_FILE, []);
    let found = false;
    for (const r of reports) {
      if (r.numero === numero) {
        r.statut = status;
        found = true;
      }
    }
    if (!found) {
      throw new Error(`Aucun signalement trouve pour le numero ${numero}`);
    }
    await writeLocalFile(REPORTS_FILE, reports);

    const audit = await readLocalFile(AUDIT_FILE, []);
    audit.push({ numero, action: status, moderator, timestamp: new Date().toISOString() });
    await writeLocalFile(AUDIT_FILE, audit);
  });
}

async function getConfirmedNumbersLocal() {
  const reports = await readLocalFile(REPORTS_FILE, []);
  const confirmed = new Set(reports.filter((r) => r.statut === 'confirme').map((r) => r.numero));
  return [...confirmed];
}

async function listAuditLocal() {
  return readLocalFile(AUDIT_FILE, []);
}

async function createAgentLocal({ username, passwordHash }) {
  return withLock(async () => {
    const agents = await readLocalFile(AGENTS_FILE, []);
    if (agents.some((a) => a.username === username)) {
      throw new Error(`Un agent existe deja avec le nom d'utilisateur ${username}`);
    }
    const agent = {
      id: crypto.randomUUID(),
      username,
      passwordHash,
      createdAt: new Date().toISOString()
    };
    agents.push(agent);
    await writeLocalFile(AGENTS_FILE, agents);
    return agent;
  });
}

async function findAgentByUsernameLocal(username) {
  const agents = await readLocalFile(AGENTS_FILE, []);
  return agents.find((a) => a.username === username) || null;
}

async function listAgentsLocal() {
  const agents = await readLocalFile(AGENTS_FILE, []);
  return agents.map(({ id, username, createdAt }) => ({ id, username, createdAt }));
}

async function createSessionLocal({ token, agentId, expiresAt }) {
  return withLock(async () => {
    const sessions = await readLocalFile(SESSIONS_FILE, []);
    sessions.push({ token, agentId, expiresAt });
    await writeLocalFile(SESSIONS_FILE, sessions);
  });
}

async function findValidSessionLocal(token) {
  const sessions = await readLocalFile(SESSIONS_FILE, []);
  const session = sessions.find((s) => s.token === token);
  if (!session || new Date(session.expiresAt).getTime() <= Date.now()) return null;

  const agents = await readLocalFile(AGENTS_FILE, []);
  const agent = agents.find((a) => a.id === session.agentId);
  if (!agent) return null;
  return { agentId: agent.id, username: agent.username };
}

async function deleteSessionLocal(token) {
  return withLock(async () => {
    const sessions = await readLocalFile(SESSIONS_FILE, []);
    await writeLocalFile(SESSIONS_FILE, sessions.filter((s) => s.token !== token));
  });
}

// ---------------------------------------------------------------------------
// Backend Postgres (Neon) : utilise des que DATABASE_URL est defini. Chaque
// ecriture combine insertion/mise a jour et journal d'audit dans une seule
// requete SQL (CTE), pour que Postgres les execute de facon atomique sans
// verrou applicatif. Schema : db/schema.sql (applique via scripts/migrate-db.js).
// ---------------------------------------------------------------------------

function mapReportRow(row) {
  return {
    id: row.id,
    numero: row.numero,
    motif: row.motif,
    reporterHash: row.reporter_hash,
    statut: row.statut,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at
  };
}

function mapAuditRow(row) {
  return {
    numero: row.numero,
    action: row.action,
    moderator: row.moderator,
    timestamp: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at
  };
}

async function addReportPostgres({ numero, motif, reporterHash }) {
  const db = sql();
  // Trois requetes separees plutot qu'une seule CTE : dans une CTE Postgres,
  // toutes les sous-requetes partagent le meme instantane (snapshot), donc un
  // comptage qui relit la table ne verrait pas la ligne tout juste inseree par
  // une autre sous-requete de la meme requete. Des requetes successives n'ont
  // pas ce probleme : chacune voit ce que la precedente vient de valider.
  //
  // Remarque : sous deux requetes vraiment simultanees sur le meme numero et
  // des instances serverless differentes, l'escalade peut se produire un
  // signalement plus tard que le seuil exact (chaque requete ne voit que ce
  // qui est deja commit au moment ou elle demarre). Sans consequence sur la
  // securite : la confirmation reste toujours soumise a un moderateur humain,
  // quel que soit ce statut intermediaire.
  const [inserted] = await db`
    INSERT INTO signalements (numero, motif, reporter_hash)
    VALUES (${numero}, ${motif || ''}, ${reporterHash})
    RETURNING *
  `;

  await db`
    UPDATE signalements SET statut = 'a_verifier'
    WHERE numero = ${numero} AND statut = 'en_attente'
      AND (SELECT count(DISTINCT reporter_hash) FROM signalements WHERE numero = ${numero})
        >= ${CONFIRM_THRESHOLD}
  `;

  const [fresh] = await db`SELECT * FROM signalements WHERE id = ${inserted.id}`;
  return mapReportRow(fresh);
}

async function listReportsPostgres() {
  const db = sql();
  const rows = await db`SELECT * FROM signalements ORDER BY created_at ASC, id ASC`;
  return rows.map(mapReportRow);
}

async function updateReportStatusPostgres(numero, status, moderator) {
  const db = sql();
  const rows = await db`
    WITH mis_a_jour AS (
      UPDATE signalements SET statut = ${status} WHERE numero = ${numero} RETURNING id
    ),
    journalise AS (
      INSERT INTO audit (numero, action, moderator)
      SELECT ${numero}, ${status}, ${moderator} WHERE EXISTS (SELECT 1 FROM mis_a_jour)
      RETURNING id
    )
    SELECT count(*)::int AS nb FROM mis_a_jour
  `;
  if (rows[0].nb === 0) {
    throw new Error(`Aucun signalement trouve pour le numero ${numero}`);
  }
}

async function getConfirmedNumbersPostgres() {
  const db = sql();
  const rows = await db`SELECT DISTINCT numero FROM signalements WHERE statut = 'confirme'`;
  return rows.map((r) => r.numero);
}

async function listAuditPostgres() {
  const db = sql();
  const rows = await db`SELECT * FROM audit ORDER BY created_at ASC, id ASC`;
  return rows.map(mapAuditRow);
}

function mapAgentRow(row) {
  return {
    id: row.id,
    username: row.username,
    passwordHash: row.password_hash,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at
  };
}

async function createAgentPostgres({ username, passwordHash }) {
  const db = sql();
  const existing = await db`SELECT 1 FROM agents WHERE username = ${username}`;
  if (existing.length > 0) {
    throw new Error(`Un agent existe deja avec le nom d'utilisateur ${username}`);
  }
  const [row] = await db`
    INSERT INTO agents (username, password_hash)
    VALUES (${username}, ${passwordHash})
    RETURNING *
  `;
  return mapAgentRow(row);
}

async function findAgentByUsernamePostgres(username) {
  const db = sql();
  const [row] = await db`SELECT * FROM agents WHERE username = ${username}`;
  return row ? mapAgentRow(row) : null;
}

async function listAgentsPostgres() {
  const db = sql();
  const rows = await db`SELECT id, username, created_at FROM agents ORDER BY created_at ASC`;
  return rows.map((row) => ({
    id: row.id,
    username: row.username,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at
  }));
}

async function createSessionPostgres({ token, agentId, expiresAt }) {
  const db = sql();
  await db`
    INSERT INTO sessions (token, agent_id, expires_at)
    VALUES (${token}, ${agentId}, ${expiresAt})
  `;
}

async function findValidSessionPostgres(token) {
  const db = sql();
  const [row] = await db`
    SELECT s.agent_id, a.username
    FROM sessions s
    JOIN agents a ON a.id = s.agent_id
    WHERE s.token = ${token} AND s.expires_at > now()
  `;
  return row ? { agentId: row.agent_id, username: row.username } : null;
}

async function deleteSessionPostgres(token) {
  const db = sql();
  await db`DELETE FROM sessions WHERE token = ${token}`;
}

// ---------------------------------------------------------------------------
// API publique : choisit le backend selon la presence de DATABASE_URL.
// ---------------------------------------------------------------------------

export async function addReport(params) {
  return usesPostgres() ? addReportPostgres(params) : addReportLocal(params);
}

export async function listReports() {
  return usesPostgres() ? listReportsPostgres() : listReportsLocal();
}

export async function updateReportStatus(numero, status, moderator) {
  return usesPostgres()
    ? updateReportStatusPostgres(numero, status, moderator)
    : updateReportStatusLocal(numero, status, moderator);
}

export async function getConfirmedNumbers() {
  return usesPostgres() ? getConfirmedNumbersPostgres() : getConfirmedNumbersLocal();
}

export async function listAudit() {
  return usesPostgres() ? listAuditPostgres() : listAuditLocal();
}

export async function createAgent(params) {
  return usesPostgres() ? createAgentPostgres(params) : createAgentLocal(params);
}

export async function findAgentByUsername(username) {
  return usesPostgres() ? findAgentByUsernamePostgres(username) : findAgentByUsernameLocal(username);
}

export async function listAgents() {
  return usesPostgres() ? listAgentsPostgres() : listAgentsLocal();
}

export async function createSession(params) {
  return usesPostgres() ? createSessionPostgres(params) : createSessionLocal(params);
}

export async function findValidSession(token) {
  return usesPostgres() ? findValidSessionPostgres(token) : findValidSessionLocal(token);
}

export async function deleteSession(token) {
  return usesPostgres() ? deleteSessionPostgres(token) : deleteSessionLocal(token);
}
