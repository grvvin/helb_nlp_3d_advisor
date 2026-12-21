export class TextMLModel {
  constructor(nlpPipeline, k = 3) {
    this.nlp = nlpPipeline;
    this.k = k;
    this.trainingVectors = [];
    this.classes = [
      'APPEAL_ORPHAN_VULNERABLE',
      'APPEAL_INCOME_SHOCK',
      'APPEAL_DISABILITY_MEDICAL',
      'APPEAL_SIBLING_BURDEN',
      'INQUIRY_UPKEEP_DISBURSEMENT'
    ];
  }

  fit(corpus) {
    const processedDocs = corpus.map(item => ({
      ...item,
      stems: this.nlp.process(item.text).stems
    }));

    this.nlp.fitTFIDF(processedDocs.map(d => d.stems));
    this.trainingVectors = processedDocs.map(d => ({
      id: d.id,
      label: d.label,
      vector: this.nlp.vectorize(d.stems)
    }));
  }

  cosineSimilarity(vecA, vecB) {
    let dot = 0;
    for (let i = 0; i < vecA.length; i++) dot += vecA[i] * vecB[i];
    return dot;
  }

  predict(tfidfVector, excludeId = null) {
    const scored = this.trainingVectors
      .filter(item => item.id !== excludeId)
      .map(item => ({
        id: item.id,
        label: item.label,
        similarity: Math.max(0, this.cosineSimilarity(tfidfVector, item.vector))
      }))
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, this.k);

    const classWeights = {};
    this.classes.forEach(c => (classWeights[c] = 0));

    let totalWeight = 0;
    scored.forEach(neighbor => {
      const weight = neighbor.similarity + 1e-6;
      classWeights[neighbor.label] += weight;
      totalWeight += weight;
    });

    const probabilities = {};
    let topClass = this.classes[0];
    let maxProb = -1;

    this.classes.forEach(c => {
      const prob = Number((classWeights[c] / totalWeight).toFixed(4));
      probabilities[c] = prob;
      if (prob > maxProb) {
        maxProb = prob;
        topClass = c;
      }
    });

    return { topClass, confidence: maxProb, probabilities, neighbors: scored };
  }

  evaluateLeaveOneOut() {
    let correct = 0;
    this.trainingVectors.forEach(sample => {
      const pred = this.predict(sample.vector, sample.id);
      if (pred.topClass === sample.label) correct++;
    });
    return {
      totalSamples: this.trainingVectors.length,
      correctPredictions: correct,
      accuracy: Number(((correct / this.trainingVectors.length) * 100).toFixed(2))
    };
  }
}