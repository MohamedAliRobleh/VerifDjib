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

test('detecte un blocage de compte meme avec le nom de la marque entre les deux mots', () => {
  const result = scoreRules('Votre compte Waafi sera suspendu si vous ne confirmez pas');
  assert.ok(result.reasons.some((r) => r.id === 'compte_bloque'), 'compte_bloque aurait du se declencher malgre le nom de marque intercale');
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

test('mentionner Waafi ou D-Money avec la bonne orthographe ne declenche pas la regle marque_deformee', () => {
  const r1 = scoreRules('Pour consulter votre solde Waafi, composez *155# a tout moment');
  assert.ok(!r1.reasons.some((r) => r.id === 'marque_deformee'), 'orthographe correcte "Waafi" ne doit pas etre penalisee');

  const r2 = scoreRules('Merci d avoir utilise D-Money pour votre transfert');
  assert.ok(!r2.reasons.some((r) => r.id === 'marque_deformee'), 'orthographe correcte "D-Money" ne doit pas etre penalisee');
});

test('detecte toujours une orthographe reellement deformee de la marque', () => {
  const r1 = scoreRules('Alerte Waaf1 : votre compte necessite une verification');
  assert.ok(r1.reasons.some((r) => r.id === 'marque_deformee'), 'waaf1 (orthographe deformee) devrait etre detecte');

  const r2 = scoreRules('Service Dmoneyy : confirmez votre identite');
  assert.ok(r2.reasons.some((r) => r.id === 'marque_deformee'), 'dmoneyy (orthographe deformee) devrait etre detecte');
});

test('detecte une demande de code au tutoiement (donne, envoie...)', () => {
  const result = scoreRules("bonjour c'est d money, votre compte va etre ferme, donne ton code de verification vite");
  assert.ok(result.score >= 30, `score attendu >= 30, obtenu ${result.score}`);
  assert.ok(result.reasons.some((r) => r.id === 'demande_code'));
});

test('detecte une demande de code recu par sms, meme sans le mot secret/pin', () => {
  const result = scoreRules('Pour valider le retrait de votre client donnez-moi le code recu par sms');
  assert.ok(result.score >= 30, `score attendu >= 30, obtenu ${result.score}`);
  assert.ok(result.reasons.some((r) => r.id === 'demande_code'));
});

test('le score est plafonne a 100', () => {
  const result = scoreRules(
    'URGENT code secret pin mot de passe felicitations vous avez gagne loterie tombola cadeau gratuit compte bloque suspendu carte bloquee transferer argent frais verser'
  );
  assert.ok(result.score <= 100);
});
