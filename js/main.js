import './AFrameComponents.js';
import { NLPPipeline } from './NLPPipeline.js';
import { TextMLModel } from './TextMLModel.js';
import { InferenceEngine } from './InferenceEngine.js';

async function bootstrap() {
  const [gazetteer, corpus, kb] = await Promise.all([
    fetch('data/gazetteer.json').then(r => r.json()),
    fetch('data/training_corpus.json').then(r => r.json()),
    fetch('data/knowledge_base.json').then(r => r.json())
  ]);

  const nlp = new NLPPipeline(gazetteer);
  const ml = new TextMLModel(nlp, 3);
  ml.fit(corpus);
  console.log('k-NN Leave-One-Out Validation:', ml.evaluateLeaveOneOut());

  const engine = new InferenceEngine(kb);
  const scene = document.querySelector('a-scene');
  const inputBox = document.getElementById('appeal-input');

  const runAnalysis = (text) => {
    if (!text.trim()) return;
    const nlpRes = nlp.process(text);
    const mlRes = ml.predict(nlpRes.tfidfVector);
    const logicRes = engine.evaluate(nlpRes, mlRes);

    scene.emit('helb-evaluated', {
      tokens: nlpRes.stems,
      entities: nlpRes.entities,
      currentBand: nlpRes.entities.currentBand,
      ml: mlRes,
      logic: logicRes,
      recommendedBand: logicRes.recommendedBand,
      requiredDocuments: logicRes.requiredDocuments,
      isAuditFlagged: logicRes.isAuditFlagged
    });
  };

  document.getElementById('analyze-btn').addEventListener('click', () => runAnalysis(inputBox.value));

  document.getElementById('preset-orphan').addEventListener('click', () => {
    inputBox.value = 'I am a total orphan from Nyeri County studying at Karatina University. Both parents passed away and I have zero income, yet I was placed in Band 4.';
    runAnalysis(inputBox.value);
  });

  document.getElementById('preset-shock').addEventListener('click', () => {
    inputBox.value = 'My father was retrenched and works as a casual laborer earning Ksh 11000 per month with 3 siblings in secondary school. Please review my Band 4 allocation.';
    runAnalysis(inputBox.value);
  });

  document.getElementById('preset-disability').addEventListener('click', () => {
    inputBox.value = 'I am registered with NCPWD due to visual impairment and require specialized assistive devices. My guardian earns Ksh 14000 monthly and I was placed in Band 3.';
    runAnalysis(inputBox.value);
  });
}

bootstrap();