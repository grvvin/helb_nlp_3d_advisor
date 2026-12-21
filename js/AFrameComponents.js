AFRAME.registerComponent('band-pillar', {
  schema: {
    band: { type: 'number', default: 1 },
    baseHeight: { type: 'number', default: 1.5 }
  },
  init() {
    this.el.sceneEl.addEventListener('helb-evaluated', (e) => {
      const { recommendedBand, currentBand, isAuditFlagged } = e.detail;
      const isRec = recommendedBand === this.data.band;
      const isOld = currentBand === this.data.band && recommendedBand && recommendedBand < currentBand;

      let targetColor = '#334155';
      let targetHeight = this.data.baseHeight;

      if (isAuditFlagged && this.data.band === 1) {
        targetColor = '#ef4444'; // Crimson audit flag
      } else if (isRec) {
        targetColor = '#10b981'; // Emerald green approved band
        targetHeight = this.data.baseHeight + 1.3;
      } else if (isOld) {
        targetColor = '#f59e0b'; // Amber previous disputed band
      }

      this.el.setAttribute('material', 'color', targetColor);
      this.el.setAttribute('animation__scale', {
        property: 'scale',
        to: `1 ${targetHeight / this.data.baseHeight} 1`,
        dur: 700,
        easing: 'easeOutQuad'
      });
    });
  }
});

AFRAME.registerComponent('doc-node', {
  schema: { docId: { type: 'string' } },
  init() {
    this.el.sceneEl.addEventListener('helb-evaluated', (e) => {
      const required = e.detail.requiredDocuments.includes(this.data.docId);
      this.el.setAttribute('material', {
        color: required ? '#38bdf8' : '#1e293b',
        opacity: required ? 1.0 : 0.35
      });
      this.el.setAttribute('animation__spin', {
        property: 'rotation',
        to: required ? '0 360 0' : '0 0 0',
        loop: required,
        dur: 4000,
        easing: 'linear'
      });
    });
  }
});

AFRAME.registerComponent('xai-hud', {
  init() {
    this.el.sceneEl.addEventListener('helb-evaluated', (e) => {
      const { tokens, entities, ml, logic } = e.detail;
      const traceStr = logic.proofTrace.map(r => `${r.ruleId}->${r.consequent}(${r.cf})`).join(' | ');
      const hudText = [
        `=== 3D XAI LIVE INFERENCE TRACE (CASE STUDY C6) ===`,
        `[1] STEMS       : ${tokens.slice(0, 12).join(', ')}`,
        `[2] NER FACTS   : Orphan=${entities.orphanType || 'none'} | Income=KES ${entities.monthlyIncome ?? 'N/A'} | Siblings=${entities.siblingCount} | OldBand=${entities.currentBand ?? 'N/A'}`,
        `[3] k-NN ML TOP : ${ml.topClass} (${(ml.confidence * 100).toFixed(1)}%)`,
        `[4] RULE CHAIN  : ${traceStr || 'None'}`,
        `[5] VERDICT     : ${logic.isAuditFlagged ? 'AUDIT FLAG (R5 CONTRADICTION)' : (logic.recommendedBand ? `BAND ${logic.recommendedBand} (KES ${logic.upkeepAmount} UPKEEP) | CF=${logic.confidenceCF}` : 'GENERAL POLICY GUIDANCE')}`
      ].join('\n');

      this.el.setAttribute('text', 'value', hudText);
    });
  }
});