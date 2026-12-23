const formulaire = document.getElementById('formulaire-signaler');
const resultat = document.getElementById('resultat');
const bouton = document.getElementById('bouton-signaler');

function afficherMessage(texte, estErreur) {
  resultat.innerHTML = '';
  const p = document.createElement('p');
  p.className = estErreur ? 'erreur' : 'note';
  p.setAttribute('tabindex', '-1');
  p.textContent = texte;
  resultat.appendChild(p);
  p.focus();
}

formulaire.addEventListener('submit', async (event) => {
  event.preventDefault();
  const numero = document.getElementById('numero').value.trim();
  const motif = document.getElementById('motif').value;

  if (!numero) {
    afficherMessage('Le numero a signaler est obligatoire.', true);
    return;
  }

  bouton.disabled = true;
  bouton.textContent = 'Envoi...';

  try {
    const reponse = await fetch('/api/report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ numero, motif })
    });
    const donnees = await reponse.json();
    if (!reponse.ok) {
      afficherMessage(donnees.error || 'Une erreur est survenue.', true);
    } else {
      afficherMessage('Merci, votre signalement a ete enregistre.', false);
      formulaire.reset();
    }
  } catch (err) {
    afficherMessage('Connexion impossible. Verifiez votre reseau et reessayez.', true);
  } finally {
    bouton.disabled = false;
    bouton.textContent = 'Envoyer le signalement';
  }
});
