# CLAUDE.md

## Commandes
- `npm install` — installer les dependances
- `npm run dev` — serveur local (`scripts/dev-server.js`), http://localhost:3000. Charge
  `.env.local` s'il existe (donc la vraie base Neon si `vercel env pull` a ete fait).
- `npm test` — tests unitaires (`node --test`, decouverte automatique dans `tests/`). Toujours
  vert sans base ni reseau : les tests Postgres se sautent automatiquement si `DATABASE_URL`
  n'est pas defini.
- `npm run test:db` — tests contre la vraie base Neon (`tests/store.postgres.test.js`),
  necessite `.env.local` avec `DATABASE_URL`.
- `npm run db:push` — applique `db/schema.sql` sur la base Neon pointee par `.env.local`.
- `npm run evaluate` — precision/rappel du detecteur sur `data/eval-messages.json`

## Architecture
- `api/*.js` — fonctions serverless Vercel (`export default async function handler(req, res)`),
  servies aussi localement par `scripts/dev-server.js` (memes aides `res.status/json/send`).
- `lib/detect.js` — moteur de detection, combine `rules.js` + `links.js` + `phone.js` + `bayes.js`.
- `lib/store.js` — stockage : Postgres (Neon) si `DATABASE_URL` est defini, sinon fichier local
  `.data/` (dev uniquement, jamais utilise en production). Schema : `db/schema.sql`.
- `public/` — pages HTML/CSS/JS sans framework, une page par route (`index.html` = `/`).
- `data/training-messages.json` — exemples fictifs pour entrainer le classifieur bayesien.
- `data/eval-messages.json` — jeu de test **distinct**, jamais utilise pour l'entrainement.

## Conventions
- Modules ES partout (`type: module`), pas de dependance sans raison explicite dans le code.
- Tout le texte dynamique cote client passe par `textContent`/`createElement`, jamais `innerHTML`
  avec une valeur venant de l'utilisateur ou de l'API (protection XSS).
- Francais uniquement : aucun texte en somali ne doit etre ajoute.
- TDD : un test echoue avant chaque correctif, `npm test` doit rester vert.

## Regles de securite
- **Pas de cle de tableau de bord par defaut.** `DASHBOARD_KEY` doit etre definie ; sinon
  acces refuse partout (`lib/auth.js`, verification a temps constant).
- La cle passe uniquement par l'en-tete `x-dashboard-key`, jamais dans l'URL/query string.
- **Moderation du tableau de bord (`/api/dashboard`, `/api/export`) : deux voies d'acces**,
  arbitrees par `lib/dashboardAuth.js` (`resolveDashboardIdentity`). Un jeton de session
  (`x-session-token`, obtenu via `/api/login`) identifie un agent nominatif reel ; l'identite
  du moderateur dans l'audit vient alors de la session, jamais d'un champ fourni par le
  client. La `DASHBOARD_KEY` (`x-dashboard-key`) reste une voie admin separee, reservee a la
  creation de comptes d'agents (`/api/agents.js`) ; moderer via cette cle exige encore un
  champ `moderator` explicite dans la requete. Mots de passe haches avec `lib/password.js`
  (scrypt + sel aleatoire, comparaison a temps constant) ; comparaison toujours effectuee
  meme si l'identifiant est inconnu, pour ne pas reveler par le temps de reponse quels
  identifiants existent.
- Export CSV : toute cellule passe par `lib/csvSafe.js` (neutralise `=`, `+`, `-`, `@` en tete
  de cellule contre l'injection de formule).
- Un signalement seul ne bloque jamais un numero : il faut plusieurs signaleurs distincts
  (seuil dans `lib/store.js`) ou une confirmation moderateur (`/api/dashboard`, action
  `confirme`/`rejete`), journalisee dans l'audit. L'empreinte de signaleur (`lib/reporterHash.js`)
  se base uniquement sur l'IP (+ sel) : ne jamais y ajouter le user-agent ou un autre en-tete
  controle par le client, qui permettrait a un seul attaquant de se faire passer pour
  plusieurs signaleurs distincts.
- Webhook Twilio (`api/twilio-webhook.js`) **desactive** sauf `TWILIO_ENABLED=true` + signature
  verifiee (`lib/twilioSignature.js`). Ne jamais l'activer sans acces fournis explicitement.
- Webhook Infobip (`api/infobip-webhook.js`) **desactive** sauf `INFOBIP_ENABLED=true` + signature
  `X-Hub-Signature` verifiee (`lib/infobipSignature.js`, HMAC-SHA256 sur le corps brut —
  `bodyParser: false` obligatoire, voir `scripts/dev-server.js`). Ne jamais l'activer sans
  acces fournis explicitement.
- Limitation de requetes en memoire par IP (`lib/rateLimit.js`) sur `/api/verify`,
  `/api/report`, `/api/whatsapp`, `/api/dashboard`, `/api/export` — a remplacer par un
  store partage si le trafic grandit (limite connue : ne tient pas compte entre
  plusieurs instances serverless).
- IP client lue via `x-vercel-forwarded-for` (fallback `x-forwarded-for`), voir
  `lib/http.js`. La documentation Vercel ne garantit pas explicitement une protection
  totale contre la usurpation d'IP : **a verifier sur un vrai deploiement** avant de
  compter dessus pour autre chose que freiner les abus les plus simples.
- Ne jamais afficher ni committer de secret (cles, tokens) dans le code ou `.env`.
