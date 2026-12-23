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
- Le stockage actuel (fichier local / Blob) n'est pas une base transactionnelle : une
  comparaison d'options et une recommandation sont a faire (lot "Donnees").
- Le bot `/whatsapp` est une simulation locale. L'integration Twilio reelle existe dans
  le code (`api/twilio-webhook.js`, signature verifiee) mais reste **desactivee** tant
  que les acces Twilio ne sont pas fournis.
