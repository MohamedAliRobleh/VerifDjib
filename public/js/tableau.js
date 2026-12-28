const CLE_SESSION_STORAGE = 'verifdjib_session_token';

let jetonSession = sessionStorage.getItem(CLE_SESSION_STORAGE) || '';

const sectionConnexion = document.getElementById('connexion');
const sectionTableau = document.getElementById('tableau-bord');
const erreurConnexion = document.getElementById('erreur-connexion');
const erreurTableau = document.getElementById('erreur-tableau');
const erreurAdmin = document.getElementById('erreur-admin');
const corpsSignalements = document.getElementById('corps-signalements');
const corpsAudit = document.getElementById('corps-audit');

function afficherErreur(element, message) {
  element.className = 'erreur';
  element.textContent = message || '';
}

function creerCellule(texte) {
  const td = document.createElement('td');
  td.textContent = texte ?? '';
  return td;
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
    boutonConfirmer.textContent = 'Confirmer';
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

function deconnecter() {
  jetonSession = '';
  sessionStorage.removeItem(CLE_SESSION_STORAGE);
  sectionTableau.hidden = true;
}

async function chargerTableau() {
  afficherErreur(erreurTableau, '');
  try {
    const reponse = await fetch('/api/dashboard', {
      headers: { 'x-session-token': jetonSession }
    });
    if (reponse.status === 401) {
      afficherErreur(erreurConnexion, 'Session expiree ou invalide, reconnectez-vous.');
      deconnecter();
      return;
    }
    const donnees = await reponse.json();
    if (!reponse.ok) {
      afficherErreur(erreurTableau, donnees.error || 'Erreur lors du chargement.');
      return;
    }
    sectionTableau.hidden = false;
    rendreSignalements(donnees.reports || []);
    rendreAudit(donnees.audit || []);
  } catch (err) {
    afficherErreur(erreurTableau, 'Connexion impossible.');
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
      afficherErreur(erreurTableau, donnees.error || 'Erreur lors de la moderation.');
      return;
    }
    await chargerTableau();
  } catch (err) {
    afficherErreur(erreurTableau, 'Connexion impossible.');
  }
}

document.getElementById('bouton-connexion').addEventListener('click', async () => {
  afficherErreur(erreurConnexion, '');
  const username = document.getElementById('identifiant').value.trim();
  const password = document.getElementById('mot-de-passe').value;
  try {
    const reponse = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    const donnees = await reponse.json();
    if (!reponse.ok) {
      afficherErreur(erreurConnexion, donnees.error || 'Connexion refusee.');
      return;
    }
    jetonSession = donnees.token;
    sessionStorage.setItem(CLE_SESSION_STORAGE, jetonSession);
    document.getElementById('mot-de-passe').value = '';
    await chargerTableau();
  } catch (err) {
    afficherErreur(erreurConnexion, 'Connexion impossible.');
  }
});

document.getElementById('bouton-actualiser').addEventListener('click', chargerTableau);

document.getElementById('bouton-export').addEventListener('click', async () => {
  afficherErreur(erreurTableau, '');
  try {
    const reponse = await fetch('/api/export', {
      headers: { 'x-session-token': jetonSession }
    });
    if (!reponse.ok) {
      const donnees = await reponse.json().catch(() => ({}));
      afficherErreur(erreurTableau, donnees.error || "Erreur lors de l'export.");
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
    afficherErreur(erreurTableau, 'Connexion impossible.');
  }
});

document.getElementById('bouton-creer-agent').addEventListener('click', async () => {
  afficherErreur(erreurAdmin, '');
  const cleAdmin = document.getElementById('cle-admin').value;
  const nouvelIdentifiant = document.getElementById('nouvel-identifiant').value.trim();
  const nouveauMotDePasse = document.getElementById('nouveau-mot-de-passe').value;
  try {
    const reponse = await fetch('/api/agents', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-dashboard-key': cleAdmin
      },
      body: JSON.stringify({ username: nouvelIdentifiant, password: nouveauMotDePasse })
    });
    const donnees = await reponse.json();
    if (!reponse.ok) {
      afficherErreur(erreurAdmin, donnees.error || 'Erreur lors de la creation du compte.');
      return;
    }
    document.getElementById('nouvel-identifiant').value = '';
    document.getElementById('nouveau-mot-de-passe').value = '';
    erreurAdmin.className = 'confirmation';
    erreurAdmin.textContent = `Compte "${donnees.username}" cree.`;
  } catch (err) {
    afficherErreur(erreurAdmin, 'Connexion impossible.');
  }
});

if (jetonSession) {
  chargerTableau();
}
