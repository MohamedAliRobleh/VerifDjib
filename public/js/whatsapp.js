const VERDICT_LABELS = {
  danger: 'Danger : signes clairs d’arnaque',
  suspect: 'Suspect : restez prudent',
  ok: 'Aucun signe d’arnaque detecte'
};

const chat = document.getElementById('chat');
const formulaire = document.getElementById('formulaire-chat');
const champMessage = document.getElementById('message');
const bouton = document.getElementById('bouton-envoyer');

function ajouterBulle(texte, type) {
  const bulle = document.createElement('div');
  bulle.className = `bulle ${type}`;
  bulle.textContent = texte;
  chat.appendChild(bulle);
  bulle.scrollIntoView({ behavior: 'smooth', block: 'end' });
  return bulle;
}

formulaire.addEventListener('submit', async (event) => {
  event.preventDefault();
  const texte = champMessage.value.trim();
  if (!texte) return;

  ajouterBulle(texte, 'utilisateur');
  champMessage.value = '';
  bouton.disabled = true;

  const bulleBot = ajouterBulle('Analyse en cours...', 'bot');

  try {
    const reponse = await fetch('/api/whatsapp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: texte })
    });
    const donnees = await reponse.json();
    if (!reponse.ok) {
      bulleBot.textContent = donnees.error || 'Une erreur est survenue.';
    } else {
      bulleBot.textContent = `${VERDICT_LABELS[donnees.verdict] || donnees.verdict} — ${donnees.advice}`;
    }
  } catch (err) {
    bulleBot.textContent = 'Connexion impossible. Reessayez.';
  } finally {
    bouton.disabled = false;
    champMessage.focus();
  }
});
