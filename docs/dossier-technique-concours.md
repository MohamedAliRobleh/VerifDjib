# VérifDjib — Dossier technique
### Concours national de l'innovation en cybersécurité — ANC / CLE, édition 2027

---

## 1. Résumé

À Djibouti, les arnaques par mobile money (faux gains, faux agents D-Money/Waafi, fausses alertes de blocage de compte, faux transferts par erreur, faux prêts, fausses offres d'emploi) touchent des citoyens qui n'ont souvent aucun moyen simple de vérifier un message suspect avant de payer. **VérifDjib** est un outil gratuit qui analyse en quelques secondes un SMS, un lien ou un numéro, donne un avis clair ("ok" / "suspect" / "arnaque probable"), et permet de signaler un numéro frauduleux pour alerter les autres citoyens et les autorités.

Le projet est entièrement fonctionnel, déployé en production, et testé en conditions réelles avec une vraie base de données.

---

## 2. Équipe

**Mohamed Ali Robleh** — Analyste informatique bilingue | Professeur (C#) au Collège La Cité | Sécurité SAP | Administration systèmes.

**Moussa Hassan** — Spécialiste en cybersécurité | Sécurité cloud (Azure & AWS) | Gestion des identités et accès (IAM) | Microsoft Sentinel | Réponse aux incidents | certifications Security+, CySA+, SC-200.

L'équipe combine une expérience de terrain en administration système/développement et une expertise en cybersécurité cloud (IAM, détection, réponse aux incidents), directement appliquée à la conception sécurisée de VérifDjib (authentification, anti-abus, gestion des secrets, revue de sécurité).

---

## 3. Le problème

Les arnaques par mobile money se répandent par SMS, WhatsApp et appels, en se faisant passer pour des opérateurs (D-Money, Waafi), des proches, ou des offres attractives. Les victimes n'ont généralement aucun outil accessible pour vérifier un message avant d'agir, et les numéros frauduleux signalés par une victime ne sont pas partagés avec les autres citoyens ni avec les autorités de façon structurée.

VérifDjib s'adresse à deux publics :
- **Les citoyens** : vérifier un message/lien/numéro avant d'agir, et signaler une arnaque.
- **Les autorités** (ANC, opérateurs) : disposer d'un tableau de bord de modération et d'une liste de numéros confirmés frauduleux, exportable pour blocage.

---

## 4. La solution

### Pour les citoyens
- **`/` — Vérification instantanée** : colle un SMS, un lien ou un numéro, obtiens un score et un avis explicatif en français.
- **`/signaler`** : signale un numéro frauduleux (motif, canal, catégorie).
- **`/whatsapp`** : interface de démonstration simulant un assistant WhatsApp. En parallèle, deux intégrations réelles avec l'API WhatsApp Business (Twilio et Infobip) sont codées, déployées et activées en production — les messages envoyés sont bien livrés (confirmé par WhatsApp lui-même), mais le routage vers notre webhook ne fonctionne pas encore de bout en bout pour l'un comme pour l'autre ; le diagnostic est en cours (voir section 9). Par honnêteté, cette fonctionnalité n'est donc pas encore présentée comme opérationnelle.

### Pour les autorités
- **`/tableau`** : tableau de bord de modération protégé par clé d'accès — liste des signalements, confirmation ou rejet par un modérateur, journal d'audit complet.
- **Export CSV** : liste des numéros confirmés frauduleux, prête à être utilisée par les opérateurs pour du blocage, avec neutralisation des injections de formule (protection contre l'ouverture dans Excel/Sheets).

---

## 5. Architecture technique

- **Stack** : Node.js 22+, modules ES natifs, zéro framework côté front (HTML/CSS/JS servis directement), fonctions serverless Vercel côté API.
- **Moteur de détection** (`lib/detect.js`), qui combine quatre signaux :
  1. **Règles** (`rules.js`) : mots-clés et tournures typiques des arnaques connues (gain surprise, urgence, demande de code, blocage de compte, etc.).
  2. **Analyse de liens** (`links.js`) : détection de domaines suspects ou imitant des marques connues ; les domaines réellement officiels (`d-money.dj`, `dt.dj`, `waafi.com`) sont traités comme "à confirmer" tant qu'ils n'ont pas été vérifiés auprès des opérateurs — aucune affirmation non vérifiée n'est faite.
  3. **Analyse de numéro** (`phone.js`) : format, préfixes, cohérence avec la numérotation djiboutienne.
  4. **Classifieur bayésien naïf** (`bayes.js`), entraîné sur un jeu d'exemples fictifs écrit en interne (`data/training-messages.json`), distinct du jeu d'évaluation.
- **Stockage** : base Postgres gérée (Neon, via Vercel Marketplace) — signalements et journal d'audit en production ; secours local en fichier pour le seul développement (jamais utilisé en production).
- **Déploiement** : production continue sur Vercel, déploiement automatique à chaque modification du code sur la branche principale (GitHub).

---

## 6. Sécurité

La sécurité a été traitée comme un axe central, pas un ajout :

- **Aucune clé d'accès par défaut** : sans configuration explicite, l'accès au tableau de bord est toujours refusé. Comparaison à temps constant pour éviter les attaques temporelles.
- **Anti-abus des signalements** : un signalement isolé ne bloque jamais un numéro — il faut plusieurs signaleurs réellement distincts (identifiés par IP, jamais par un en-tête que l'utilisateur contrôle) ou une confirmation humaine par un modérateur, journalisée dans l'audit.
- **Limitation de requêtes** par adresse IP sur tous les points d'entrée sensibles (vérification, signalement, tableau de bord, export).
- **Export CSV sécurisé** contre l'injection de formule.
- **Canaux WhatsApp (Twilio et Infobip) désactivés par défaut** (`TWILIO_ENABLED` / `INFOBIP_ENABLED`), chacun avec vérification de signature obligatoire dès qu'il est activé — jamais branché sans accès officiels fournis explicitement par le porteur du projet.
- **Revue de sécurité dédiée** menée sur l'ensemble du code (catégories : validation des entrées, authentification, cryptographie, injection, exposition de données). Une vulnérabilité réelle a été identifiée et corrigée pendant le développement (usurpation possible de l'identité d'un signaleur via un en-tête contrôlé par le client) — corrigée, testée, déployée.

---

## 7. Résultats obtenus

- **Déployé en production**, accessible publiquement, connecté à une vraie base de données Postgres (pas une simulation).
- **85 tests automatisés** (`node --test`), dont une suite dédiée exécutée contre la vraie base de production (7/7 réussis), pratique de développement piloté par les tests tout au long du projet.
- **Évaluation interne du détecteur** : 100 % de précision et de rappel sur un jeu de 32 messages fictifs écrits en interne, distinct des exemples d'entraînement. *Important, par honnêteté : ce chiffre vient d'un petit jeu de test interne, pas d'une mesure en conditions réelles — il ne doit pas être lu comme une performance de terrain.*
- **Pas encore de données d'adoption réelle ni de retours d'utilisateurs externes** au moment de la rédaction de ce dossier — c'est précisément l'étape suivante (voir section 9).

---

## 8. Niveau de maturité (auto-évaluation honnête)

VérifDjib dépasse le simple prototype : la fonction principale (vérification + signalement + modération) fonctionne de bout en bout, en production, avec une vraie base de données, et a été testée automatiquement de façon approfondie. Il manque cependant, pour revendiquer pleinement le niveau MVP tel que défini par le concours, des **retours de vrais testeurs externes** — démarche en cours au moment du dépôt du dossier.

Nous situons honnêtement VérifDjib entre **Prototype avancé et MVP**, en progression active vers MVP.

---

## 9. Prochaines étapes

- Recueillir les retours d'au moins deux vrais testeurs à Djibouti.
- Résoudre le problème de routage empêchant les messages WhatsApp entrants (Twilio comme Infobip, déjà activés en production avec signature vérifiée) d'atteindre notre webhook — diagnostic en cours.
- Comptes nominatifs pour les agents d'autorité (authentification individuelle, remplaçant la clé d'accès partagée actuelle).
- Vérification formelle des domaines officiels des opérateurs auprès de D-Money, Waafi et de l'ANC.
- Discussion avec l'ANC et les opérateurs sur l'usage de la liste de numéros confirmés frauduleux.

---

## 10. Confidentialité

Le code source de VérifDjib n'est pas rendu public dans ce dossier dans le cadre du concours ; l'accès au dépôt de code (avec instructions) est fourni séparément comme preuve de démonstration, conformément aux règles de confidentialité du concours.
