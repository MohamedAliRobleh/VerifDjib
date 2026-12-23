const SCAM_LABEL = 'arnaque';
const HAM_LABEL = 'legitime';

// Attend un texte deja normalise pour les messages a classer (voir detect.js) ;
// pour les exemples d'entrainement (francais complet, sans abreviations), la
// normalisation n'aurait de toute facon aucun effet.
function tokenize(text) {
  return (text || '').toLowerCase().match(/[a-zàâäéèêëîïôöùûüç']+/g) || [];
}

export function trainClassifier(examples) {
  const labels = {
    [SCAM_LABEL]: { docCount: 0, wordCounts: new Map(), totalWords: 0 },
    [HAM_LABEL]: { docCount: 0, wordCounts: new Map(), totalWords: 0 }
  };
  const vocab = new Set();
  let totalDocs = 0;

  for (const example of examples) {
    const label = labels[example.label];
    if (!label) continue;
    totalDocs += 1;
    label.docCount += 1;
    for (const word of tokenize(example.text)) {
      vocab.add(word);
      label.totalWords += 1;
      label.wordCounts.set(word, (label.wordCounts.get(word) || 0) + 1);
    }
  }

  return { labels, vocab, totalDocs };
}

function logLikelihood(model, label, words) {
  const stats = model.labels[label];
  const vocabSize = model.vocab.size || 1;
  const prior = stats.docCount / model.totalDocs || 1e-6;
  let logProb = Math.log(prior);
  for (const word of words) {
    const count = stats.wordCounts.get(word) || 0;
    const probability = (count + 1) / (stats.totalWords + vocabSize);
    logProb += Math.log(probability);
  }
  return logProb;
}

export function classify(model, text) {
  const words = tokenize(text);
  const logScam = logLikelihood(model, SCAM_LABEL, words);
  const logHam = logLikelihood(model, HAM_LABEL, words);
  const maxLog = Math.max(logScam, logHam);
  const expScam = Math.exp(logScam - maxLog);
  const expHam = Math.exp(logHam - maxLog);
  const probability = expScam / (expScam + expHam);
  return {
    probability,
    label: probability >= 0.5 ? SCAM_LABEL : HAM_LABEL
  };
}
