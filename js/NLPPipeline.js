export class NLPPipeline {
  constructor(gazetteer) {
    this.gazetteer = gazetteer;
    this.stopWords = new Set(gazetteer.stop_words);
    this.negations = new Set(gazetteer.protected_negations);
    this.vocab = new Map();
    this.idf = new Float64Array(0);
  }

  segmentSentences(text) {
    const safe = text.replace(/\b(Ksh|Mr|Mrs|Ms|Dr|No|Cert)\./gi, '$1<DOT>');
    return safe.split(/[.!?]+/).map(s => s.replace(/<DOT>/g, '.').trim()).filter(Boolean);
  }

  tokenize(text) {
    return text
      .toLowerCase()
      .replace(/ksh\.?\s*/gi, 'ksh_')
      .replace(/[^a-z0-9_\s]/g, ' ')
      .split(/\s+/)
      .filter(Boolean);
  }

  removeStopWords(tokens) {
    return tokens.filter(t => this.negations.has(t) || !this.stopWords.has(t));
  }

  stem(token) {
    if (token.startsWith('ksh_') || /^\d+$/.test(token)) return token;
    return token
      .replace(/(orphaned|orphanhood|orphans)$/, 'orphan')
      .replace(/(unemployed|unemployment)$/, 'unemploy')
      .replace(/(retrenched|retrenchment)$/, 'retrench')
      .replace(/(disabilities|disabled|disability)$/, 'disabl')
      .replace(/(appealing|appeals|appealed)$/, 'appeal')
      .replace(/(siblings|sibling)$/, 'sibl')
      .replace(/(deceased|passing|passed)$/, 'deceas')
      .replace(/(studying|studies|studied)$/, 'studi')
      .replace(/(allocation|allocations)$/, 'alloc')
      .replace(/(ing|ed|ly|es|s)$/, '');
  }

  extractEntities(rawText) {
    const lower = rawText.toLowerCase();
    const entities = {
      orphanType: null,
      orphanNegated: /\b(not|no|neither)\s+(an?\s+)?(total\s+|partial\s+)?orphan\b/i.test(rawText),
      disabilityDetected: false,
      disabilityNegated: /\b(no|not|without)\s+(any\s+)?disability\b/i.test(rawText),
      incomeShockDetected: false,
      monthlyIncome: null,
      siblingCount: 0,
      currentBand: null,
      county: null,
      university: null
    };

    if (this.gazetteer.orphan_indicators.total.some(p => lower.includes(p))) {
      entities.orphanType = 'total';
    } else if (this.gazetteer.orphan_indicators.partial.some(p => lower.includes(p))) {
      entities.orphanType = 'partial';
    }

    entities.disabilityDetected = this.gazetteer.disability_indicators.some(k => lower.includes(k));
    entities.incomeShockDetected = this.gazetteer.income_shock_indicators.some(k => lower.includes(k));

    const incomeMatch = rawText.match(/(?:ksh|kes)\.?\s*(\d[\d,]*)/i);
    if (incomeMatch) {
      entities.monthlyIncome = parseInt(incomeMatch[1].replace(/,/g, ''), 10);
    } else if (lower.includes('zero income') || lower.includes('no income')) {
      entities.monthlyIncome = 0;
    }

    const sibMatch = rawText.match(/(\d+)\s*(?:siblings|brothers|sisters|dependants|children)/i);
    if (sibMatch) entities.siblingCount = parseInt(sibMatch[1], 10);

    const bandMatch = rawText.match(/band\s*([1-5])/i);
    if (bandMatch) entities.currentBand = parseInt(bandMatch[1], 10);

    entities.county = this.gazetteer.counties.find(c => lower.includes(c)) || null;
    entities.university = this.gazetteer.universities.find(u => lower.includes(u)) || null;

    return entities;
  }

  process(rawText) {
    const sentences = this.segmentSentences(rawText);
    const rawTokens = this.tokenize(rawText);
    const filteredTokens = this.removeStopWords(rawTokens);
    const stems = filteredTokens.map(t => this.stem(t));
    const entities = this.extractEntities(rawText);
    const tfidfVector = this.vocab.size > 0 ? this.vectorize(stems) : null;
    return { sentences, rawTokens, filteredTokens, stems, entities, tfidfVector };
  }

  fitTFIDF(tokenizedDocs) {
    const df = new Map();
    const N = tokenizedDocs.length;
    tokenizedDocs.forEach(docStems => {
      new Set(docStems).forEach(term => df.set(term, (df.get(term) || 0) + 1));
    });

    let idx = 0;
    df.forEach((_, term) => this.vocab.set(term, idx++));

    this.idf = new Float64Array(this.vocab.size);
    df.forEach((docFreq, term) => {
      this.idf[this.vocab.get(term)] = Math.log((N + 1) / (docFreq + 1)) + 1;
    });
  }

  vectorize(stems) {
    const vec = new Float64Array(this.vocab.size);
    if (!stems.length) return vec;

    const tf = new Map();
    stems.forEach(s => tf.set(s, (tf.get(s) || 0) + 1));

    let normSq = 0;
    tf.forEach((count, term) => {
      if (this.vocab.has(term)) {
        const i = this.vocab.get(term);
        const val = (count / stems.length) * this.idf[i];
        vec[i] = val;
        normSq += val * val;
      }
    });

    const norm = Math.sqrt(normSq);
    if (norm > 0) {
      for (let i = 0; i < vec.length; i++) vec[i] /= norm;
    }
    return vec;
  }
}