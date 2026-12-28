const CLE_SESSION_STORAGE = 'verifdjib_session_token';
const CLE_USERNAME_STORAGE = 'verifdjib_session_username';

const jetonSession = sessionStorage.getItem(CLE_SESSION_STORAGE);

if (!jetonSession) {
  window.location.href = '/tableau';
}

document.getElementById('nom-agent').textContent = sessionStorage.getItem(CLE_USERNAME_STORAGE) || '';

const erreurTableau = document.getElementById('erreur-tableau');
const corpsSignalements = document.getElementById('corps-signalements');
const corpsAudit = document.getElementById('corps-audit');

function afficherErreur(message) {
  erreurTableau.textContent = message || '';
}

function creerCellule(texte) {
  const td = document.createElement('td');
  td.textContent = texte ?? '';
  return td;
}

function rendreStats(reports) {
  const compteur = { en_attente: 0, a_verifier: 0, confirme: 0 };
  for (const report of reports) {
    if (report.statut in compteur) compteur[report.statut] += 1;
  }
  document.getElementById('stat-en-attente').textContent = compteur.en_attente;
  document.getElementById('stat-a-verifier').textContent = compteur.a_verifier;
  document.getElementById('stat-confirme').textContent = compteur.confirme;
}

function rendreSignalements(reports) {
  corpsSignalements.innerHTML = '';
  for (const report of reports) {
    const tr = document.createElement('tr');
    tr.appendChild(creerCellule(report.numero));
    tr.appendChild(creerCellule(report.motif));
    tr.appendChild(creerCellule(report.statut));
    tr.appendChild(creerCellule(new Date(report.createdAt).toLocaleString('fr-FR')));

    const tdAction = document.createElement('td');
    const boutonConfirmer = document.createElement('button');
    boutonConfirmer.textContent = 'Bloquer';
    boutonConfirmer.addEventListener('click', () => moderer(report.numero, 'confirme'));

    const boutonRejeter = document.createElement('button');
    boutonRejeter.textContent = 'Rejeter';
    boutonRejeter.addEventListener('click', () => moderer(report.numero, 'rejete'));

    tdAction.appendChild(boutonConfirmer);
    tdAction.appendChild(document.createTextNode(' '));
    tdAction.appendChild(boutonRejeter);
    tr.appendChild(tdAction);

    corpsSignalements.appendChild(tr);
  }
}

function rendreAudit(audit) {
  corpsAudit.innerHTML = '';
  for (const entree of audit) {
    const tr = document.createElement('tr');
    tr.appendChild(creerCellule(entree.numero));
    tr.appendChild(creerCellule(entree.action));
    tr.appendChild(creerCellule(entree.moderator));
    tr.appendChild(creerCellule(new Date(entree.timestamp).toLocaleString('fr-FR')));
    corpsAudit.appendChild(tr);
  }
}

async function deconnecter() {
  const jeton = jetonSession;
  sessionStorage.removeItem(CLE_SESSION_STORAGE);
  sessionStorage.removeItem(CLE_USERNAME_STORAGE);
  if (jeton) {
    try {
      await fetch('/api/logout', { method: 'POST', headers: { 'x-session-token': jeton } });
    } catch (err) {
      // La deconnexion locale reste effective meme si l'appel reseau echoue.
    }
  }
  window.location.href = '/tableau';
}

async function chargerTableau() {
  afficherErreur('');
  try {
    const reponse = await fetch('/api/dashboard', {
      headers: { 'x-session-token': jetonSession }
    });
    if (reponse.status === 401) {
      deconnecter();
      return;
    }
    const donnees = await reponse.json();
    if (!reponse.ok) {
      afficherErreur(donnees.error || 'Erreur lors du chargement.');
      return;
    }
    rendreStats(donnees.reports || []);
    rendreSignalements(donnees.reports || []);
    rendreAudit(donnees.audit || []);
  } catch (err) {
    afficherErreur('Connexion impossible.');
  }
}

async function moderer(numero, action) {
  try {
    const reponse = await fetch('/api/dashboard', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-session-token': jetonSession
      },
      body: JSON.stringify({ numero, action })
    });
    const donnees = await reponse.json();
    if (!reponse.ok) {
      afficherErreur(donnees.error || 'Erreur lors de la moderation.');
      return;
    }
    await chargerTableau();
  } catch (err) {
    afficherErreur('Connexion impossible.');
  }
}

document.getElementById('bouton-actualiser').addEventListener('click', chargerTableau);

document.getElementById('bouton-export').addEventListener('click', async () => {
  afficherErreur('');
  try {
    const reponse = await fetch('/api/export', {
      headers: { 'x-session-token': jetonSession }
    });
    if (!reponse.ok) {
      const donnees = await reponse.json().catch(() => ({}));
      afficherErreur(donnees.error || "Erreur lors de l'export.");
      return;
    }
    const blob = await reponse.blob();
    const url = URL.createObjectURL(blob);
    const lien = document.createElement('a');
    lien.href = url;
    lien.download = 'blocklist.csv';
    document.body.appendChild(lien);
    lien.click();
    lien.remove();
    URL.revokeObjectURL(url);
  } catch (err) {
    afficherErreur('Connexion impossible.');
  }
});

document.getElementById('lien-deconnexion').addEventListener('click', (evenement) => {
  evenement.preventDefault();
  deconnecter();
});

if (jetonSession) {
  chargerTableau();
}
