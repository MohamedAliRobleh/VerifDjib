import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

const REPORTS_FILE = 'reports.json';
const AUDIT_FILE = 'audit.json';

// Seuil de signalements distincts avant escalade vers la moderation humaine.
// Jamais de confirmation automatique : un moderateur doit valider (lib/auth.js).
const CONFIRM_THRESHOLD = 3;

function dataDir() {
  return process.env.VERIFDJIB_DATA_DIR || path.join(process.cwd(), '.data');
}

function usesBlobStorage() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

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

// NOTE non verifiee : ce chemin Vercel Blob n'a pas encore ete teste contre un vrai
// BLOB_READ_WRITE_TOKEN. A valider avant mise en production, et a reconsiderer au profit
// d'une vraie base transactionnelle pour les donnees de moderation (voir lot "Donnees").
async function readBlob(name, fallback) {
  const { list } = await import('@vercel/blob');
  const { blobs } = await list({ prefix: name });
  const match = blobs.find((b) => b.pathname === name);
  if (!match) return fallback;
  const res = await fetch(match.url, {
    headers: { Authorization: `Bearer ${process.env.BLOB_READ_WRITE_TOKEN}` }
  });
  if (!res.ok) return fallback;
  return res.json();
}

async function writeBlob(name, data) {
  const { put } = await import('@vercel/blob');
  await put(name, JSON.stringify(data, null, 2), {
    access: 'private',
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: 'application/json'
  });
}

async function readJson(name, fallback) {
  return usesBlobStorage() ? readBlob(name, fallback) : readLocalFile(name, fallback);
}

async function writeJson(name, data) {
  return usesBlobStorage() ? writeBlob(name, data) : writeLocalFile(name, data);
}

// Serialise les cycles lecture-modification-ecriture : sans ce verrou, deux
// signalements simultanes peuvent lire le meme fichier avant que l'un des deux
// n'ecrive, et le second ecrase alors le premier. Protege contre la perte de
// donnees au sein d'un meme processus (une instance serverless) ; ne protege pas
// contre plusieurs instances concurrentes, limite inherente au stockage fichier/Blob.
let writeLock = Promise.resolve();
function withLock(task) {
  const run = writeLock.then(task, task);
  writeLock = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

export async function addReport({ numero, motif, reporterHash }) {
  return withLock(async () => {
    const reports = await readJson(REPORTS_FILE, []);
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

    await writeJson(REPORTS_FILE, reports);
    return report;
  });
}

export async function listReports() {
  return readJson(REPORTS_FILE, []);
}

export async function updateReportStatus(numero, status, moderator) {
  return withLock(async () => {
    const reports = await readJson(REPORTS_FILE, []);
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
    await writeJson(REPORTS_FILE, reports);

    const audit = await readJson(AUDIT_FILE, []);
    audit.push({ numero, action: status, moderator, timestamp: new Date().toISOString() });
    await writeJson(AUDIT_FILE, audit);
  });
}

export async function getConfirmedNumbers() {
  const reports = await readJson(REPORTS_FILE, []);
  const confirmed = new Set(reports.filter((r) => r.statut === 'confirme').map((r) => r.numero));
  return [...confirmed];
}

export async function listAudit() {
  return readJson(AUDIT_FILE, []);
}
