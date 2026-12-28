import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scoreRules } from '../lib/rules.js';

test('detecte une demande de code confidentiel', () => {
  const result = scoreRules('Donnez-nous votre code secret pour debloquer votre compte');
  assert.ok(result.score >= 30, `score attendu >= 30, obtenu ${result.score}`);
  assert.ok(result.reasons.length > 0);
});

test('detecte un faux gain de loterie', () => {
  const result = scoreRules('Felicitations, vous avez gagne 500000 FDJ a la tombola');
  assert.ok(result.score >= 20);
});

test('detecte un message urgent de blocage de compte', () => {
  const result = scoreRules('Votre compte D-Money sera suspendu dans 24h, agissez immediatement');
  assert.ok(result.score >= 20);
});

test('ne declenche rien sur un message neutre', () => {
  const result = scoreRules('Bonjour, le rendez-vous est confirme pour demain a 10h');
  assert.equal(result.score, 0);
  assert.deepEqual(result.reasons, []);
});

test('un vrai code de verification envoye par le service n est pas une demande de code', () => {
  const result = scoreRules('Votre code de verification est 482913. Ne le partagez avec personne.');
  assert.equal(result.score, 0, `score attendu 0, obtenu ${result.score}`);
});

test('detecte toujours une demande explicite meme avec donner a l infinitif', () => {
  const result = scoreRules('Merci de nous donner votre pin pour continuer');
  assert.ok(result.score >= 30);
});

test('detecte une demande meme quand le mot-code precede le verbe', () => {
  const result = scoreRules('Code secret requis, merci de nous le transmettre rapidement');
  assert.ok(result.score >= 30, `score attendu >= 30, obtenu ${result.score}`);
});

test('detecte une demande meme avec beaucoup de mots entre le verbe et le mot-code', () => {
  const result = scoreRules(
    'Merci de bien vouloir nous communiquer dans les plus brefs delais votre code secret'
  );
  assert.ok(result.score >= 30, `score attendu >= 30, obtenu ${result.score}`);
});

test('un conseil de securite au negatif n est pas une demande de code', () => {
  const result = scoreRules('Ne communiquez jamais votre code a qui que ce soit');
  assert.equal(result.score, 0, `score attendu 0, obtenu ${result.score}`);
});

test('detecte un faux remboursement via composition d un code USSD', () => {
  const result = scoreRules(
    'Une erreur de transfert a ete detectee sur votre compte. Pour recevoir votre remboursement de 25000 FDJ, composez *123*1234# maintenant.'
  );
  assert.ok(result.score >= 30, `score attendu >= 30, obtenu ${result.score}`);
  assert.ok(result.reasons.some((r) => r.id === 'code_ussd'), 'la regle code_ussd aurait du se declencher');
});

test('une simple instruction USSD legitime (consultation de solde) ne declenche rien', () => {
  const result = scoreRules('Composez *123# pour consulter votre solde D-Money a tout moment.');
  assert.ok(
    !result.reasons.some((r) => r.id === 'code_ussd'),
    'la regle code_ussd ne doit pas se declencher sans narratif suspect (remboursement/erreur/blocage)'
  );
});

test('maintenant declenche le signal d urgence', () => {
  const result = scoreRules('Repondez maintenant pour eviter tout probleme');
  assert.ok(result.score >= 15, `score attendu >= 15, obtenu ${result.score}`);
});

test('le score est plafonne a 100', () => {
  const result = scoreRules(
    'URGENT code secret pin mot de passe felicitations vous avez gagne loterie tombola cadeau gratuit compte bloque suspendu carte bloquee transferer argent frais verser'
  );
  assert.ok(result.score <= 100);
});
