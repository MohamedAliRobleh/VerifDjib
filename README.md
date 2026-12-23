# VerifDjib

VerifDjib aide les Djiboutiens a reperer une arnaque au mobile money avant de payer.
Outil en francais uniquement.

- **Citoyens** : verifier un SMS, un lien ou un numero (`/`), signaler une arnaque (`/signaler`), essayer un bot WhatsApp simule (`/whatsapp`).
- **Autorites et operateurs** : tableau de bord protege par cle (`/tableau`), moderation des signalements, export CSV des numeros confirmes.

En ligne : https://verifdjib.vercel.app

> L'ancienne adresse `https://ilaalin.vercel.app` (ancien nom du projet) doit continuer
> de fonctionner. C'est une decision de configuration de domaine/alias Vercel a prendre
> avec vous au moment du deploiement : rien n'a ete casse ici, mais la redirection n'a
> pas encore ete mise en place (aucun deploiement n'a ete fait sans votre accord).

## Demarrage

```bash
npm install
cp .env.example .env   # puis renseignez au moins DASHBOARD_KEY
npm run dev             # serveur local sur http://localhost:3000
npm test                 # tests unitaires (node --test)
npm run evaluate         # precision/rappel sur un jeu de test interne
```

## Variables d'environnement

Voir `.env.example`. **`DASHBOARD_KEY` est obligatoire** pour acceder a `/tableau` et
`/api/export` : sans elle, l'acces est toujours refuse (pas de cle par defaut).

## Technique

- Node.js 20+, modules ES, HTML/CSS/JS sans framework.
- Fonctions serverless Vercel dans `api/`.
- Stockage : Vercel Blob en production (si `BLOB_READ_WRITE_TOKEN` est defini), fichier
  local dans `.data/` en developpement. **Ce chemin Blob n'a pas encore ete teste contre
  un vrai token** : a valider avant toute mise en production.
- Detection (`lib/detect.js`) : regles (`lib/rules.js`), analyse de liens
  (`lib/links.js`), analyse de numero (`lib/phone.js`) et classifieur bayesien naif
  local (`lib/bayes.js`), entraine sur des exemples fictifs (`data/training-messages.json`).

## A propos des chiffres

Le score affiche par `npm run evaluate` vient d'un **petit jeu de test ecrit en interne**
par l'equipe VerifDjib (`data/eval-messages.json`). Ce n'est **pas** une mesure de
terrain, et il ne doit jamais etre presente comme tel a l'ANC, D-Money ou Waafi.

## Domaines officiels

Les domaines `d-money.dj`, `dt.dj` et `waafi.com` sont utilises dans le code comme
domaines officiels de reference pour la detection de liens imitant ces marques.
**Ils sont presumes officiels et marques "a confirmer"** : a verifier aupres des
operateurs avant toute communication publique.

## Limites connues (prototype)

- Le "nom de moderateur" du tableau de bord est un champ texte libre, pas un vrai
  compte authentifie. Des comptes nominatifs reels restent a construire.
- Le stockage actuel (fichier local / Blob) n'est pas une base transactionnelle.
  Recommandation : **Neon Postgres** (palier gratuit pour demarrer, serverless,
  s'integre nativement a Vercel) — a provisionner quand vous etes pret (voir
  "Migration prevue" ci-dessous). Pas encore fait : ca engage un compte/service
  externe, donc ca attend votre feu vert.
- Le bot `/whatsapp` est une simulation locale. L'integration Twilio reelle existe dans
  le code (`api/twilio-webhook.js`, signature verifiee) mais reste **desactivee** tant
  que les acces Twilio ne sont pas fournis.
- Stockage fichier/Blob : un verrou en memoire evite la perte de donnees entre
  requetes simultanees sur une meme instance, mais pas entre plusieurs instances
  serverless. Encore une raison de migrer vers une vraie base le moment venu.

## Migration prevue (quand la base sera provisionnee)

Schema envisage (3 tables), reprenant tel quel ce que `lib/store.js` fait deja avec
des fichiers JSON :

- `signalements` (id, numero, motif, reporter_hash, statut, created_at)
- `audit` (id, numero, action, moderateur_id, created_at)
- `comptes` (id, nom, email, mot_de_passe_hash, role, created_at) — pour les
  comptes nominatifs des autorites, pas encore implemente

`lib/store.js` isole deja toute la logique de stockage derriere des fonctions
(`addReport`, `listReports`, `updateReportStatus`...) : migrer consiste a remplacer
l'implementation fichier/Blob par des requetes SQL, sans toucher aux appelants
(`api/*.js`). Les donnees fictives (`data/*.json`) ne migrent jamais : elles servent
uniquement aux tests et a l'evaluation, separees des vraies donnees de production.
