import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { applySecurityHeaders } from '../lib/http.js';

const racine = new URL('../', import.meta.url);

function entetesLocaux() {
  const entetes = {};
  applySecurityHeaders({ setHeader: (cle, valeur) => { entetes[cle] = valeur; } });
  return entetes;
}

function directivesCsp() {
  const csp = entetesLocaux()['Content-Security-Policy'] || '';
  return Object.fromEntries(
    csp.split(';').map((d) => d.trim().split(/\s+/)).map(([nom, ...sources]) => [nom, sources.join(' ')])
  );
}

test('la CSP limite tout a la meme origine par defaut', () => {
  const csp = directivesCsp();
  assert.equal(csp['default-src'], "'self'");
  assert.equal(csp['script-src'], "'self'");
  assert.equal(csp['object-src'], "'none'");
  assert.equal(csp['base-uri'], "'none'");
  assert.equal(csp['frame-ancestors'], "'none'");
});

test('la CSP autorise les polices Google utilisees par les pages', () => {
  const csp = directivesCsp();
  assert.equal(csp['style-src'], "'self' https://fonts.googleapis.com");
  assert.equal(csp['font-src'], 'https://fonts.gstatic.com');
});

test('vercel.json envoie les memes en-tetes de securite que lib/http.js', async () => {
  const config = JSON.parse(await fs.readFile(new URL('vercel.json', racine), 'utf-8'));
  const regle = config.headers.find((r) => r.source === '/(.*)');
  const entetesVercel = Object.fromEntries(regle.headers.map((h) => [h.key, h.value]));
  assert.deepEqual(entetesVercel, entetesLocaux());
});

test('aucune page ne contient de style ou de script en ligne, bloques par la CSP', async () => {
  const dossier = new URL('public/', racine);
  const pages = (await fs.readdir(dossier)).filter((f) => f.endsWith('.html'));
  assert.ok(pages.length > 0);
  for (const page of pages) {
    const html = await fs.readFile(new URL(page, dossier), 'utf-8');
    assert.doesNotMatch(html, /\sstyle=|<style|\son[a-z]+=|<script(?![^>]*\ssrc=)/i, page);
  }
});
