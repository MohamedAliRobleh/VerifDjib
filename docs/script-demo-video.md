# VérifDjib — Script vidéo de démonstration (5 minutes max)

Conseil d'enregistrement : capture d'écran du navigateur + voix en direct (pas besoin de montage).
Ouvre les pages à l'avance dans des onglets séparés pour ne pas perdre de temps à taper les URLs.
Garde un œil sur un chronomètre — mieux vaut 4 min propres que 5:30 coupées au montage.

---

## 0:00 – 0:20 — Le problème (à dire face caméra ou en voix off sur le logo/titre)

> "À Djibouti, de plus en plus de gens reçoivent des SMS ou des messages WhatsApp qui imitent
> D-Money ou Waafi : faux gains, fausses alertes de blocage de compte, faux transferts. VérifDjib
> permet de vérifier un message en quelques secondes, avant d'agir."

---

## 0:20 – 1:30 — Vérification citoyenne (`/`)

Action : ouvrir `https://verifdjib.vercel.app/`, coller un message d'arnaque réaliste, cliquer "Vérifier".

Exemple de message à coller :
> "Felicitations ! Vous avez gagne 500000 FDJ avec D-Money. Envoyez votre code recu par SMS pour debloquer votre gain."

> "Je colle ici un message typique d'arnaque reçu par SMS... et en quelques secondes, VérifDjib
> l'identifie comme dangereux, avec les raisons précises : annonce de gain inattendu, demande de
> code secret — deux signes classiques d'arnaque."

Puis, en contraste, coller un message anodin (ex: "Bonjour, comment vas-tu ?") pour montrer que l'outil ne crie pas au loup pour rien.

---

## 1:30 – 2:00 — Signaler un numéro (`/signaler`)

Action : ouvrir `/signaler`, remplir un numéro et un motif, soumettre.

> "Si quelqu'un reçoit une arnaque, il peut aussi signaler le numéro ici. Un seul signalement
> ne bloque jamais un numéro — il en faut plusieurs, de personnes différentes, ou une
> confirmation par un modérateur humain. C'est voulu : ça évite qu'une seule personne mal
> intentionnée fasse bloquer un numéro innocent."

---

## 2:00 – 2:30 — Assistant WhatsApp simulé (`/whatsapp`)

Action : ouvrir `/whatsapp`, envoyer le même message d'arnaque dans l'interface de chat.

> "Parce que WhatsApp est l'application la plus utilisée à Djibouti, VérifDjib propose aussi
> une vérification directement dans une conversation — ici en version démo, l'intégration
> réelle avec WhatsApp Business est en cours de finalisation."

---

## 2:30 – 3:30 — Tableau de bord des autorités (`/tableau`)

Action : se connecter avec la clé, montrer la liste des signalements, confirmer ou rejeter un signalement, montrer le journal d'audit.

> "Côté autorités, ce tableau de bord liste tous les signalements en attente. Un modérateur
> peut confirmer ou rejeter chaque numéro — chaque décision est enregistrée dans un journal
> d'audit, ici, horodaté et traçable."

---

## 3:30 – 4:00 — Export pour les opérateurs

Action : cliquer sur "Exporter CSV".

> "Les numéros confirmés comme frauduleux peuvent être exportés en CSV — directement
> utilisable par les opérateurs pour du blocage."

---

## 4:00 – 4:40 — Ce qu'il y a derrière (sécurité + fiabilité)

(Peut se dire en voix off, sans forcément changer d'écran, ou montrer rapidement le dépôt GitHub / les tests qui passent)

> "VérifDjib est déployé en production, avec une vraie base de données, et testé automatiquement
> — 85 tests, dont une suite dédiée contre la vraie base de données. La sécurité a été traitée
> sérieusement : aucun accès par défaut, protection contre les abus de signalement, revue de
> sécurité dédiée avec une vulnérabilité réelle trouvée et corrigée."

---

## 4:40 – 5:00 — Conclusion

> "VérifDjib est fonctionnel aujourd'hui, pas juste une maquette. La prochaine étape : obtenir
> des retours de vrais utilisateurs à Djibouti, et discuter avec l'ANC et les opérateurs de
> l'usage de la liste des numéros confirmés. Merci."

---

## Notes pratiques

- Évite de montrer la vraie clé du tableau de bord à l'écran (coupe l'enregistrement une seconde avant de la taper, ou floute-la au montage si tu en fais un).
- Si une étape rate en direct (ex: message mal classé), ce n'est pas grave — dis simplement "comme pour tout système automatisé, il peut y avoir des cas limites" plutôt que de recommencer la vidéo en entier.
- Format accepté : vidéo de 5 minutes maximum, pas de contrainte de format précisée par le concours — un simple écran + voix suffit largement.
