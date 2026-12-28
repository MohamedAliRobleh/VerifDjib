const VERDICT_LABELS = {
  danger: 'Danger : signes clairs d’arnaque',
  suspect: 'Suspect : restez prudent',
  ok: 'Aucun signe d’arnaque detecte'
};

const NS_SVG = 'http://www.w3.org/2000/svg';

function creerElementSvg(tag, attrs) {
  const el = document.createElementNS(NS_SVG, tag);
  for (const [nom, valeur] of Object.entries(attrs)) {
    el.setAttribute(nom, valeur);
  }
  return el;
}

function creerIconeVerdict(verdict) {
  const svg = creerElementSvg('svg', {
    viewBox: '0 0 24 24',
    class: 'icone-verdict',
    'aria-hidden': 'true',
    focusable: 'false'
  });

  if (verdict === 'suspect') {
    svg.appendChild(creerElementSvg('path', {
      d: 'M12 3.2 20.8 19.2H3.2Z',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '1.6',
      'stroke-linejoin': 'round'
    }));
    svg.appendChild(creerElementSvg('line', {
      x1: '12', y1: '9.5', x2: '12', y2: '13.8',
      stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round'
    }));
    svg.appendChild(creerElementSvg('circle', { cx: '12', cy: '16.3', r: '0.9', fill: 'currentColor' }));
    return svg;
  }

  svg.appendChild(creerElementSvg('path', {
    d: 'M12 2.6 19.6 5.5V11C19.6 15.9 16.6 19.6 12 21.3 7.4 19.6 4.4 15.9 4.4 11V5.5Z',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': '1.6',
    'stroke-linejoin': 'round'
  }));

  if (verdict === 'ok') {
    svg.appendChild(creerElementSvg('path', {
      d: 'M8.6 12 10.9 14.3 15.4 9.4',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '1.8',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round'
    }));
  } else {
    svg.appendChild(creerElementSvg('line', {
      x1: '9.3', y1: '9', x2: '14.7', y2: '14.4',
      stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round'
    }));
    svg.appendChild(creerElementSvg('line', {
      x1: '14.7', y1: '9', x2: '9.3', y2: '14.4',
      stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round'
    }));
  }

  return svg;
}

function renderResultat(container, result) {
  container.innerHTML = '';

  const bloc = document.createElement('div');
  bloc.className = `verdict ${result.verdict}`;
  bloc.setAttribute('tabindex', '-1');
  bloc.appendChild(creerIconeVerdict(result.verdict));

  const contenu = document.createElement('div');
  contenu.className = 'verdict-contenu';

  const titre = document.createElement('h2');
  titre.textContent = VERDICT_LABELS[result.verdict] || result.verdict;
  contenu.appendChild(titre);

  const conseil = document.createElement('p');
  conseil.textContent = result.advice;
  contenu.appendChild(conseil);

  if (result.reasons && result.reasons.length > 0) {
    const liste = document.createElement('ul');
    liste.className = 'raisons';
    for (const raison of result.reasons) {
      const item = document.createElement('li');
      item.textContent = raison;
      liste.appendChild(item);
    }
    contenu.appendChild(liste);
  }

  bloc.appendChild(contenu);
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
