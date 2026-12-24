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

- Node.js 22+, modules ES, HTML/CSS/JS sans framework.
- Fonctions serverless Vercel dans `api/`.
- Stockage : **Postgres (Neon, via Vercel Marketplace)** des que `DATABASE_URL` est
  defini — schema dans `db/schema.sql`, applique avec `npm run db:push`. Sans cette
  variable, VerifDjib retombe sur un fichier local dans `.data/` (developpement
  uniquement, jamais utilise en production).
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
  compte authentifie. Des **comptes nominatifs reels** (table `comptes` : nom, email,
  mot de passe hache, role) restent a construire — authentification, sessions, gestion
  des acces. Une base transactionnelle existe maintenant (Neon), donc ce n'est plus
  bloque techniquement, mais c'est une fonctionnalite distincte, pas encore planifiee.
- Le bot `/whatsapp` est une simulation locale. L'integration Twilio reelle existe dans
  le code (`api/twilio-webhook.js`, signature verifiee) mais reste **desactivee** tant
  que les acces Twilio ne sont pas fournis.
- Stockage fichier local (uniquement utilise si `DATABASE_URL` est absent, donc en
  developpement) : un verrou en memoire evite la perte de donnees entre requetes
  simultanees sur une meme instance, mais pas entre plusieurs instances serverless.
  Sans objet en production, ou Postgres gere nativement les ecritures concurrentes.
- Escalade de signalements (seuil de signaleurs distincts) sous Postgres : deux
  signalements vraiment simultanes sur le meme numero et des instances serverless
  differentes peuvent retarder l'escalade d'un signalement (chacun ne voit que ce qui
  est deja valide au moment ou il demarre). Sans consequence sur la securite : la
  confirmation reste toujours soumise a un moderateur humain (`lib/store.js`).

## Base de donnees

Postgres (Neon), provisionne via le Marketplace Vercel (`vercel integration add neon`).
Schema dans `db/schema.sql` (2 tables : `signalements`, `audit`), applique avec
`npm run db:push`. `lib/store.js` isole toute la logique de stockage derriere des
fonctions (`addReport`, `listReports`, `updateReportStatus`...) : les appelants
(`api/*.js`) ne savent pas quel backend est utilise. Les donnees fictives
(`data/*.json`) ne migrent jamais : elles servent uniquement aux tests et a
l'evaluation, separees des vraies donnees de production.
