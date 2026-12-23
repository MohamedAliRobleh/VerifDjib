let cleCourante = '';
let moderateurCourant = '';

const sectionConnexion = document.getElementById('connexion');
const sectionTableau = document.getElementById('tableau-bord');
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

async function chargerTableau() {
  afficherErreur('');
  try {
    const reponse = await fetch('/api/dashboard', {
      headers: { 'x-dashboard-key': cleCourante }
    });
    if (reponse.status === 401) {
      afficherErreur('Cle invalide ou absente.');
      sectionTableau.hidden = true;
      return;
    }
    const donnees = await reponse.json();
    if (!reponse.ok) {
      afficherErreur(donnees.error || 'Erreur lors du chargement.');
      return;
    }
    sectionTableau.hidden = false;
    rendreSignalements(donnees.reports || []);
    rendreAudit(donnees.audit || []);
  } catch (err) {
    afficherErreur('Connexion impossible.');
  }
}

async function moderer(numero, action) {
  if (!moderateurCourant) {
    afficherErreur('Indiquez votre nom avant de moderer.');
    return;
  }
  try {
    const reponse = await fetch('/api/dashboard', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-dashboard-key': cleCourante
      },
      body: JSON.stringify({ numero, action, moderator: moderateurCourant })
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

document.getElementById('bouton-connexion').addEventListener('click', () => {
  cleCourante = document.getElementById('cle').value;
  moderateurCourant = document.getElementById('moderateur').value.trim();
  chargerTableau();
});

document.getElementById('bouton-actualiser').addEventListener('click', chargerTableau);

document.getElementById('bouton-export').addEventListener('click', async () => {
  afficherErreur('');
  try {
    const reponse = await fetch('/api/export', {
      headers: { 'x-dashboard-key': cleCourante }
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
