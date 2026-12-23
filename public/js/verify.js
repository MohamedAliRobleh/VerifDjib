const VERDICT_LABELS = {
  danger: 'Danger : signes clairs d’arnaque',
  suspect: 'Suspect : restez prudent',
  ok: 'Aucun signe d’arnaque detecte'
};

function renderResultat(container, result) {
  container.innerHTML = '';

  const bloc = document.createElement('div');
  bloc.className = `verdict ${result.verdict}`;
  bloc.setAttribute('tabindex', '-1');

  const titre = document.createElement('h2');
  titre.textContent = VERDICT_LABELS[result.verdict] || result.verdict;
  bloc.appendChild(titre);

  const conseil = document.createElement('p');
  conseil.textContent = result.advice;
  bloc.appendChild(conseil);

  if (result.reasons && result.reasons.length > 0) {
    const liste = document.createElement('ul');
    liste.className = 'raisons';
    for (const raison of result.reasons) {
      const item = document.createElement('li');
      item.textContent = raison;
      liste.appendChild(item);
    }
    bloc.appendChild(liste);
  }

  container.appendChild(bloc);
  bloc.focus();
}

function renderErreur(container, message) {
  container.innerHTML = '';
  const p = document.createElement('p');
  p.className = 'erreur';
  p.textContent = message;
  container.appendChild(p);
}

const formulaire = document.getElementById('formulaire-verif');
const resultat = document.getElementById('resultat');
const bouton = document.getElementById('bouton-verifier');

formulaire.addEventListener('submit', async (event) => {
  event.preventDefault();
  const texte = document.getElementById('texte').value;
  const numero = document.getElementById('numero').value;

  if (!texte.trim() && !numero.trim()) {
    renderErreur(resultat, 'Entrez un message ou un numero a verifier.');
    return;
  }

  bouton.disabled = true;
  bouton.textContent = 'Verification...';

  try {
    const reponse = await fetch('/api/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: texte, numero: numero || null })
    });
    const donnees = await reponse.json();
    if (!reponse.ok) {
      renderErreur(resultat, donnees.error || 'Une erreur est survenue.');
    } else {
      renderResultat(resultat, donnees);
    }
  } catch (err) {
    renderErreur(resultat, 'Connexion impossible. Verifiez votre reseau et reessayez.');
  } finally {
    bouton.disabled = false;
    bouton.textContent = 'Verifier maintenant';
  }
});
