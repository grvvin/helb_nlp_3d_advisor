export class InferenceEngine {
  constructor(knowledgeBase) {
    this.kb = knowledgeBase;
    this.workingMemory = new Map();
    this.proofTrace = [];
  }

  evalTrapezoid(x, { a, b, c, d }) {
    if (x === null || x === undefined) return 0;
    if (a === b && x <= c) return 1.0;
    if (c === d && x >= b) return 1.0;
    if (x <= a || x >= d) return 0.0;
    if (x >= b && x <= c) return 1.0;
    if (x > a && x < b) return (x - a) / (b - a);
    return (d - x) / (d - c);
  }

  assertFacts(nlpResult, mlResult) {
    this.workingMemory.clear();
    this.proofTrace = [];
    const { entities } = nlpResult;

    const assert = (pred, cf, source) => {
      if (cf > 0) this.workingMemory.set(pred, { cf: Number(cf.toFixed(3)), source });
    };

    if (entities.orphanType === 'total') assert('Fact_OrphanTotal', 0.98, 'NER:total');
    if (entities.orphanType === 'partial') assert('Fact_OrphanPartial', 0.95, 'NER:partial');
    assert('NOT_NegatedOrphan', entities.orphanNegated ? 0.0 : 1.0, 'NegationGuard');

    if (entities.disabilityDetected) assert('Fact_DisabilityDetected', 0.96, 'NER:disability');
    assert('NOT_NegatedDisability', entities.disabilityNegated ? 0.0 : 1.0, 'NegationGuard');

    if (entities.incomeShockDetected) assert('Fact_IncomeShockDetected', 0.92, 'NER:incomeShock');

    const incSets = this.kb.fuzzy_sets.monthlyIncome;
    const effectiveIncome = entities.monthlyIncome !== null
      ? entities.monthlyIncome
      : (entities.orphanType === 'total' || entities.incomeShockDetected ? 5000 : 25000);

    assert('Fuzzy_VeryLowIncome', this.evalTrapezoid(effectiveIncome, incSets.VeryLowIncome), `Fuzzy(${effectiveIncome})`);
    assert('Fuzzy_LowIncome', this.evalTrapezoid(effectiveIncome, incSets.LowIncome), `Fuzzy(${effectiveIncome})`);
    assert('Fuzzy_ModerateIncome', this.evalTrapezoid(effectiveIncome, incSets.ModerateIncome), `Fuzzy(${effectiveIncome})`);

    if (entities.monthlyIncome !== null && entities.monthlyIncome > 70000) {
      assert('EntityHighIncomeDetected', this.evalTrapezoid(entities.monthlyIncome, incSets.HighIncome), `HighIncome(${entities.monthlyIncome})`);
    }

    const sibRamp = this.kb.fuzzy_sets.siblingCount.HighDependentLoad;
    const sibMu = Math.min(1.0, Math.max(0.0, entities.siblingCount / sibRamp.peak));
    assert('Fuzzy_HighDependentLoad', sibMu, `FuzzySiblings(${entities.siblingCount})`);

    Object.entries(mlResult.probabilities).forEach(([cls, prob]) => {
      if (prob >= 0.35) assert(`ML_${cls}`, prob, `kNN(${(prob * 100).toFixed(1)}%)`);
    });

    const auditCheck = this.proveGoal('ContradictoryClaim');
    assert('NOT_ContradictoryClaim', auditCheck.proved && auditCheck.cf >= 0.6 ? 0.0 : 1.0, 'NonMonotonicCheck');
  }

  proveGoal(goal, visited = new Set()) {
    if (visited.has(goal)) return { proved: false, cf: 0 };
    if (this.workingMemory.has(goal)) {
      const fact = this.workingMemory.get(goal);
      return { proved: fact.cf > 0.2, cf: fact.cf };
    }

    const nextVisited = new Set(visited);
    nextVisited.add(goal);

    const matchingRules = this.kb.rules.filter(r => r.consequent === goal);
    let combinedCF = 0;
    let anyProved = false;

    for (const rule of matchingRules) {
      const subResults = rule.antecedents.map(ant => this.proveGoal(ant, nextVisited));
      let rulePremiseCF = 0;

      if (rule.operator === 'AND') {
        if (subResults.every(res => res.proved)) {
          rulePremiseCF = Math.min(...subResults.map(res => res.cf));
        }
      } else if (rule.operator === 'OR') {
        const provedSubs = subResults.filter(res => res.proved);
        if (provedSubs.length > 0) {
          rulePremiseCF = Math.max(...provedSubs.map(res => res.cf));
        }
      }

      if (rulePremiseCF > 0.2) {
        const firedCF = Number((rulePremiseCF * rule.cf).toFixed(3));
        anyProved = true;
        combinedCF = combinedCF === 0
          ? firedCF
          : Number((combinedCF + firedCF * (1 - combinedCF)).toFixed(3));

        this.proofTrace.push({
          ruleId: rule.id,
          consequent: rule.consequent,
          cf: firedCF,
          action: rule.action || null
        });
      }
    }

    if (anyProved) {
      this.workingMemory.set(goal, { cf: combinedCF, source: 'Inferred' });
    }
    return { proved: anyProved, cf: combinedCF };
  }

  evaluate(nlpResult, mlResult) {
    this.assertFacts(nlpResult, mlResult);

    const bandGoals = ['RecommendBand1', 'RecommendBand2', 'RecommendBand3', 'ProvidePolicyGuidanceOnly'];
    const bandOutcomes = bandGoals
      .map(g => ({ goal: g, ...this.proveGoal(g) }))
      .filter(res => res.proved)
      .sort((a, b) => b.cf - a.cf);

    const docGoals = [
      'Doc_DeathCertificatesBoth',
      'Doc_ChiefConfirmationLetter',
      'Doc_SingleParentDeathCertAndID',
      'Doc_NCPWDCardAndMedicalReport',
      'Doc_RetrenchmentOrSwornAffidavit',
      'Doc_SiblingAdmissionFeeStatements',
      'Doc_SignedHEFAppealForm'
    ];
    const requiredDocuments = docGoals.filter(d => this.proveGoal(d).proved);

    const topOutcome = bandOutcomes[0] || null;
    const matchedRule = topOutcome
      ? this.kb.rules.find(r => r.consequent === topOutcome.goal)
      : null;

    return {
      isAuditFlagged: this.workingMemory.get('NOT_ContradictoryClaim')?.cf === 0,
      recommendedBand: matchedRule?.action?.band || null,
      upkeepAmount: matchedRule?.action?.upkeep || null,
      confidenceCF: topOutcome ? topOutcome.cf : 0,
      requiredDocuments,
      proofTrace: this.proofTrace
    };
  }
}