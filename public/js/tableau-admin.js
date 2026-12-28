const erreurAdmin = document.getElementById('erreur-admin');

function afficherErreur(message) {
  erreurAdmin.className = 'erreur';
  erreurAdmin.textContent = message || '';
}

document.getElementById('bouton-creer-agent').addEventListener('click', async () => {
  afficherErreur('');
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
      afficherErreur(donnees.error || 'Erreur lors de la creation du compte.');
      return;
    }
    document.getElementById('nouvel-identifiant').value = '';
    document.getElementById('nouveau-mot-de-passe').value = '';
    erreurAdmin.className = 'confirmation';
    erreurAdmin.textContent = `Compte "${donnees.username}" cree.`;
  } catch (err) {
    afficherErreur('Connexion impossible.');
  }
});
