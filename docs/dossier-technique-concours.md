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

### Flux de traitement

```
Citoyen (navigateur, ou WhatsApp via Twilio/Infobip)
        │
        ▼
Fonctions serverless Vercel (api/*.js)
        │
        ▼
Moteur de détection (lib/detect.js)
  ├─ Règles (rules.js)          score additif, pondéré par motif
  ├─ Analyse de liens (links.js) × 0,6
  ├─ Analyse de numéro (phone.js) × 0,6
  └─ Bayésien naïf (bayes.js)    probabilité × 40
        │  (somme plafonnée à 100)
        ▼
Verdict : ok (score < 30) / suspect (30 ≤ score < 60) / danger (score ≥ 60)
        │
        ▼
Neon Postgres (signalements, audit) — fallback fichier local en développement uniquement
```

- **Moteur de détection** (`lib/detect.js`), qui combine quatre signaux dont les scores sont normalisés puis agrégés par une formule pondérée fixe (`rules + liens×0,6 + téléphone×0,6 + bayésien×40`, plafonnée à 100) — les poids relatifs ont été choisis pour que la probabilité bayésienne (0 à 1) pèse proportionnellement moins qu'un motif de règle clairement identifié, qui reste la source de vérité la plus fiable sur les exemples connus :
  1. **Règles** (`rules.js`) : mots-clés et tournures typiques des arnaques connues (gain surprise, urgence, demande de code, blocage de compte, etc.).
  2. **Analyse de liens** (`links.js`) : détection de domaines suspects ou imitant des marques connues ; les domaines réellement officiels (`d-money.dj`, `dt.dj`, `waafi.com`) sont traités comme "à confirmer" tant qu'ils n'ont pas été vérifiés auprès des opérateurs — aucune affirmation non vérifiée n'est faite.
  3. **Analyse de numéro** (`phone.js`) : format, préfixes, cohérence avec la numérotation djiboutienne.
  4. **Classifieur bayésien naïf** (`bayes.js`), entraîné sur un jeu d'exemples fictifs écrit en interne (`data/training-messages.json`), distinct du jeu d'évaluation.
- **Stockage** : base Postgres gérée (Neon, via Vercel Marketplace) — signalements et journal d'audit en production ; secours local en fichier pour le seul développement (jamais utilisé en production).
- **Déploiement** : production continue sur Vercel, déploiement automatique à chaque modification du code sur la branche principale (GitHub).

---

## 6. Sécurité et modèle de menaces

La sécurité a été traitée comme un axe central, pas un ajout : chaque mécanisme ci-dessous répond à une menace précise, identifiée et documentée dans le code lui-même.

### Mesures en place

- **Aucune clé d'accès par défaut** (`lib/auth.js`) : sans `DASHBOARD_KEY` configurée explicitement, l'accès au tableau de bord est toujours refusé. Comparaison en temps constant (`crypto.timingSafeEqual`) pour empêcher une attaque temporelle sur la clé (CWE-208) ; la clé ne transite jamais par l'URL ou la query string, uniquement par l'en-tête `x-dashboard-key`.
- **Anti-usurpation de signaleur (anti-Sybil)** : un signalement isolé ne bloque jamais un numéro — il faut au moins **3 signaleurs réellement distincts** (`CONFIRM_THRESHOLD`, `lib/store.js`) ou une confirmation humaine par un modérateur, journalisée dans l'audit. L'empreinte de signaleur (`lib/reporterHash.js`) repose uniquement sur l'IP (+ sel) — jamais sur un en-tête entièrement contrôlé par le client (User-Agent compris), qui permettrait à un seul attaquant de se faire passer pour plusieurs signaleurs.
- **Limitation de requêtes par adresse IP**, avec des seuils différenciés selon la sensibilité de l'action : 20 requêtes/minute sur `/api/verify` et `/api/whatsapp` (lecture, peu sensible), 10 requêtes/minute sur `/api/dashboard` et `/api/export` (accès authentifié), 5 requêtes/10 minutes sur `/api/report` (écriture, la plus exposée à l'abus).
- **Export CSV sécurisé contre l'injection de formule** (CWE-1236) : toute cellule commençant par `=`, `+`, `-` ou `@` est neutralisée avant export (`lib/csvSafe.js`), empêchant l'exécution de formule arbitraire à l'ouverture dans Excel/Sheets côté opérateur.
- **Canaux WhatsApp (Twilio et Infobip) désactivés par défaut** (`TWILIO_ENABLED` / `INFOBIP_ENABLED`), jamais activés sans accès officiels fournis explicitement par le porteur du projet. Chacun vérifie la signature du corps brut de la requête avant tout traitement : HMAC-SHA1/base64 sur l'URL et les paramètres triés pour Twilio (`X-Twilio-Signature`), HMAC-SHA256/hexadécimal sur le corps brut pour Infobip (`X-Hub-Signature`) — d'où la désactivation du parsing JSON automatique (`bodyParser: false`) pour préserver l'intégrité exacte des octets signés.
- **Revue de sécurité dédiée** menée sur l'ensemble du code (catégories : validation des entrées, authentification, cryptographie, injection, exposition de données). Une vulnérabilité réelle a été identifiée et corrigée pendant le développement (usurpation possible de l'identité d'un signaleur via un en-tête contrôlé par le client) — corrigée, testée, déployée.
- **Gestion des secrets** : aucun secret n'est jamais committé ni journalisé ; `.env*` est exclu du dépôt ; les valeurs réelles vivent exclusivement dans les variables d'environnement Vercel.

### Analyse de risques

| Menace | Impact si non traité | Mitigation | Risque résiduel assumé |
|---|---|---|---|
| Accès non autorisé au tableau de bord | Modération frauduleuse des signalements | Pas de clé par défaut, comparaison à temps constant | Pas de verrouillage après N échecs au-delà du rate limiting générique |
| Usurpation de signaleur (Sybil) | Blocage abusif d'un numéro innocent | Empreinte IP+sel, seuil de 3 signaleurs distincts, confirmation modérateur | Un attaquant disposant de plusieurs IP réelles peut encore franchir le seuil |
| Injection de formule CSV | Exécution de code côté opérateur à l'import | Neutralisation systématique des cellules à risque | Aucun identifié à ce jour pour ce vecteur |
| Usurpation d'IP cliente | Contournement de la limitation de requêtes | Lecture prioritaire de `x-vercel-forwarded-for` (positionné par l'infrastructure, pas par le client) | Non garanti explicitement par la documentation Vercel — à vérifier sur un vrai déploiement |
| Faux webhook WhatsApp (Twilio/Infobip) | Déclenchement non désiré du canal de réponse automatique | Vérification de signature HMAC obligatoire sur le corps brut avant tout traitement | Pas de protection anti-rejeu (nonce/horodatage) d'une requête déjà signée légitimement |
| Fuite de secret dans le dépôt | Compromission de la base de données ou des comptes tiers | `.env*` exclu du dépôt, secrets jamais journalisés, gestion exclusive via Vercel | Dépend de la discipline de l'équipe ; pas de détection automatisée de secrets en CI à ce jour |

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
