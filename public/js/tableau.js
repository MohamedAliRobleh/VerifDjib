const CLE_SESSION_STORAGE = 'verifdjib_session_token';
const CLE_USERNAME_STORAGE = 'verifdjib_session_username';

if (sessionStorage.getItem(CLE_SESSION_STORAGE)) {
  window.location.href = '/tableau-bord';
}

const erreurConnexion = document.getElementById('erreur-connexion');

function afficherErreur(message) {
  erreurConnexion.textContent = message || '';
}

document.getElementById('bouton-connexion').addEventListener('click', async () => {
  afficherErreur('');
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
      afficherErreur(donnees.error || 'Connexion refusee.');
      return;
    }
    sessionStorage.setItem(CLE_SESSION_STORAGE, donnees.token);
    sessionStorage.setItem(CLE_USERNAME_STORAGE, donnees.username);
    window.location.href = '/tableau-bord';
  } catch (err) {
    afficherErreur('Connexion impossible.');
  }
});
