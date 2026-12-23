// Developpe les abreviations SMS les plus courantes avant l'analyse, pour que
// "svp donnez le cte" declenche les memes signaux que "s'il vous plait donnez le compte".
// Liste volontairement limitee aux formes sans ambiguite courante en francais.
const ABBREVIATIONS = {
  bjr: 'bonjour',
  bsr: 'bonsoir',
  stp: "s'il te plait",
  svp: "s'il vous plait",
  mrc: 'merci',
  bcp: 'beaucoup',
  pr: 'pour',
  rdv: 'rendez-vous',
  mnt: 'maintenant',
  tjs: 'toujours',
  auj: "aujourd'hui",
  dem: 'demain',
  ave: 'avez',
  vs: 'vous',
  ns: 'nous',
  cte: 'compte',
  cpt: 'compte',
  tt: 'tout'
};

// Contractions courantes ecrites sans apostrophe (l'apostrophe est souvent omise en SMS).
const CONTRACTIONS_SANS_APOSTROPHE = {
  durgence: 'd urgence',
  dargent: 'd argent',
  linformation: 'l information'
};

export function normalizeText(text) {
  if (!text) return '';
  let result = text.toLowerCase();

  for (const [mot, remplacement] of Object.entries(CONTRACTIONS_SANS_APOSTROPHE)) {
    result = result.replace(new RegExp(`\\b${mot}\\b`, 'g'), remplacement);
  }

  for (const [abbr, expansion] of Object.entries(ABBREVIATIONS)) {
    result = result.replace(new RegExp(`\\b${abbr}\\b`, 'g'), expansion);
  }

  return result;
}
