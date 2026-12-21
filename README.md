# HELB Student Financing Eligibility & Appeal NLP Advisor (3D)

A self-contained, browser-native Applied NLP and Hybrid Expert System built in pure ES6+ JavaScript and A-Frame 1.7.0. Developed for **COM 316: Artificial Intelligence and Expert Systems (Case Study C6)** at Karatina University.

The system analyzes unstructured Kenyan university student appeal letters entirely client-side—without external cloud APIs—and visualizes funding-band eligibility recommendations, required supporting affidavits, and explainable logic traces inside an interactive 3D advisory kiosk.

## Key Features

- **Client-Side NLP Pipeline (`js/NLPPipeline.js`)**: Sentence segmentation, domain tokenization, negation-preserving stop-word removal, custom Kenyan academic/financial stemming, hybrid regex + gazetteer Named Entity Recognition (NER), and L2-normalized TF-IDF vectorization.
- **Browser-Native ML Classifier (`js/TextMLModel.js`)**: k-Nearest Neighbors (k-NN, `k = 3`) classifier using Cosine Similarity with distance-weighted voting across 5 appeal/inquiry classes.
- **Fuzzy Logic & Backward-Chaining Engine (`js/InferenceEngine.js`)**: 28 formal production rules (`data/knowledge_base.json`) combining First-Order Predicate Logic, trapezoidal/ramp fuzzy sets (household income and sibling load), MYCIN Certainty Factors (`CF ∈ [-1, 1]`), and non-monotonic contradiction checking (`R5`).
- **3D Advisory Kiosk & XAI HUD (`js/AFrameComponents.js`)**:
  - **5 Funding-Band Pillars**: Highlights the disputed current band in **amber** and elevates the recommended upgrade band in **emerald green**.
  - **Document Verification Nodes**: Spins and lights up required affidavits (`Death Certs`, `Chief Letter`, `NCPWD Card`, `Income Affidavit`, `Sibling Fee Stmt`) in **cyan**.
  - **Overhead 3D XAI Proof Board**: Displays live extracted stems, NER facts, top k-NN class probability, fired rule chain, and final verdict.
- **100% Offline Ready**: Bundles `aframe.min.js` locally so the app runs without an internet connection.

## Project Structure

```text
helb-c6-advisor/
├── index.html                  # A-Frame 3D scene & appeal submission console
├── aframe.min.js               # Local A-Frame 1.7.0 bundle
├── data/
│   ├── gazetteer.json          # Counties, universities, indicators, stop-words & negations
│   ├── training_corpus.json    # Labeled appeal examples for k-NN training
│   └── knowledge_base.json     # Fuzzy sets & 28 formal logic rules (R1–R28)
└── js/
    ├── NLPPipeline.js          # Text processing, NER & TF-IDF vectorizer
    ├── TextMLModel.js          # k-NN Cosine Similarity classifier
    ├── InferenceEngine.js      # Backward-chaining solver & MYCIN CF engine
    ├── AFrameComponents.js     # Custom 3D components (band-pillar, doc-node, xai-hud)
    └── main.js                 # App orchestrator & preset handlers
```

## How to Run Locally

Because the app fetches local JSON files via `fetch()`, serve it over HTTP rather than opening `index.html` directly:

- **Option 1 (VS Code Live Server):** Right-click `index.html` → **Open with Live Server**.
- **Option 2 (Python):**
  ```bash
  python -m http.server 8000
  ```
  Then open `http://localhost:8000` in your browser.

## Built-In Test Presets

1. **Total Orphan Appeal**: Detects total orphanhood, zero income, and disputed `Band 4` → recommends `Band 1` (KES 60k upkeep) and activates `Death Certs` + `Chief Letter`.
2. **Parental Retrenchment**: Detects income shock, `KES 11,000`, and `3` siblings → recommends `Band 2` (KES 55k upkeep) and activates `Income Affidavit` + `Chief Letter` + `Sibling Fee Stmt`.
3. **NCPWD Disability Appeal**: Detects disability registration and `KES 14,000` income → recommends `Band 1` and activates `NCPWD Card`.

## Tech Stack

- HTML5 / CSS3 / Vanilla ES6+ JavaScript
- A-Frame 1.7.0 (WebXR / Three.js)
- JSON Knowledge Base & Corpus

## License
