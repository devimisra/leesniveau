# LeesNiveau — Dutch Reading-Level Checker & Vocabulary Helper

**[Open the Live App](https://devimisra.github.io/leesniveau/)** · Free, private, and works offline (your text never leaves your browser)

![LeesNiveau CEFR score and reading breakdown](assets/screenshot1.jpg)
![LeesNiveau annotated text and study vocabulary list](assets/screenshot2.jpg)

**LeesNiveau** estimates the CEFR reading level (**A1–C2**) of any Dutch text and highlights the vocabulary worth studying for your level.

## How to Use
1. **Paste Dutch text** (an article, email, book excerpt, or homework) or drag & drop a `.txt`, `.md`, or `.srt` subtitle file—or click one of the built-in samples.
2. **Choose your current Dutch level** (`A1`–`B2`) to focus highlights on words slightly above your level, or filter by a specific CEFR band.
3. **Read and study:**
   - **Click any word** for its English translation, Dutch base form (lemma), and frequency—including inflected words, separable verbs (`stelde … uit` → `uitstellen`), and unlisted compounds (`industriestrategie` → `industrie + strategie`).
   - Click **Export Anki (`.tsv`)** or **Export CSV** to save your filtered study words along with their definitions and example sentences from the text.

## Run Locally

### Option A: Just Run the Web App (No Installs Needed)
The web app runs 100% in the browser—no packages or virtual environment required:

```bash
git clone https://github.com/devimisra/leesniveau.git
cd leesniveau
python3 -m http.server 8000 -d web
```

Then open [http://localhost:8000](http://localhost:8000) in your browser. Press `Ctrl + C` in the terminal to stop the server.

### Option B: Run Tests or Retrain the Model (Developers)
Requires Python 3.10+ and Node.js (for the Python ↔ JavaScript parity test):

```bash
python3 -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt

pytest -v                          # Verify Python ↔ JS parity, ONNX inference, dictionary & cache lockstep
python scripts/verify_presets.py   # Verify built-in A2/B2/C1 sample presets stay inside their CEFR bands
```

To retrain the model or regenerate the 5-fold CV diagnostic charts (`logs/*.png`):

```bash
pip install -r requirements-train.txt
python scripts/download_data.py        # Fetch ELG Dutch CEFR corpus into data/
python scripts/build_extra_corpus.py   # Fetch verified A1/C1/C2 tail passages into data/
python scripts/train_model.py          # Train XGBRegressor & export web/leesniveau_model.onnx
python scripts/analyze_features.py     # Regenerate 5-fold CV metrics, SHAP plots & error audit
```

---

<details>
<summary><strong>Under the Hood: Architecture, Feature Engineering & 5-Fold CV Benchmarks</strong></summary>

### Technical Highlights
- **100% Client-Side Inference & Installable Offline PWA:** Extracts 11 deterministic syntactic and lexical features in vanilla JavaScript with bit-exact parity against Python training, runs a compact `XGBRegressor` ONNX model via WebAssembly (`onnxruntime-web`), offloads passage annotation to a Web Worker, and supports standalone PWA installation (`manifest.json`, SVG/PNG icons) with a hybrid network-first / cache-first Service Worker (`v1.6.21`).
- **L2 Curriculum + Native Frequency Signals:** Combines **NT2Lex** textbook CEFR levels (Tack et al., 2018) with multi-sense **Wiktionary** glosses (`kaikki.org`), clause-level separable-verb (`scheidbare werkwoorden`) reconstruction, compound constituent Zipf decomposition, and `wordfreq` Zipf scores.
- **Long-Text Section Grading:** Protects common Dutch abbreviations (`o.a.`, `bijv.`, `d.w.z.`) and chunks passages exceeding 350 words into ~200-word sections, reporting per-section CEFR badges alongside a word-weighted overall score.

### 5-Fold Stratified Cross-Validation Benchmarks
Evaluated on 1,099 deduplicated CEFR-graded Dutch reference texts (`929` from `local_elg_cefr_nl` after collapsing duplicates and dropping contradictory multi-band labels, plus `170` verified `A1`/`C1`/`C2` tail passages in `extra_cefr_nl`):

| Model Configuration | 5-Fold QWK | Adj(±1) | Macro Recall | Notes |
| :--- | :---: | :---: | :---: | :--- |
| Baseline `XGBClassifier` (9 features, spaCy) | 0.552 | 86.4% | 41.3% | Training–serving POS skew |
| `XGBRegressor` + NT2Lex (15 features, 250 trees) | **0.618** | **92.2%** | **43.9%** | Correlated ratio cancellation on short pastes |
| `XGBRegressor` (Pruned 10 features, 200 trees) | 0.601 | 91.7% | 43.2% | Guiraud TTR + 200-tree cap |
| `XGBRegressor` (11 features, 200 trees, `v1.5.2`) | 0.608 | **92.7%** | 43.2% | Separable verbs, split OOV ratios & Nelder-Mead cutpoints (`MAE 0.612`) |
| `XGBRegressor` (11 features, 200 trees, `v1.6.0`) | 0.598 | 91.5% | 42.9% | Length-invariant Maas $a^2$, compound Zipf lookup & proper-noun OOV guard (`MAE 0.639`; `30–80w` MAE `0.543`) |
| `XGBRegressor` (11 features, 200 trees, `v1.6.1`) | 0.620 | 96.3% | 43.9% | Deduplicated corpus + derivational/compound NT2Lex inheritance, Maas $a^2$ & proper-noun guard (`Exact 53.8%`, `MAE 0.498`) |
| `XGBRegressor` (11 features, 200 trees, `v1.6.2`) | 0.624 | **97.0%** | 44.1% | Deduplicated corpus + multi-sense & derivational/compound NT2Lex inheritance, Maas $a^2$ (`Exact 55.4%`, `MAE 0.476`) |
| `XGBRegressor` (11 features, 200 trees, `v1.6.3`) | 0.624 | 96.2% | 48.9% | Macro-Recall-aware cutpoints (`[0.52, 1.59, 2.59, 3.21, 4.07]`) boosting C2 recall to 42% (`Exact 53.5%`, `MAE 0.504`) |
| **Current `XGBRegressor` (11 features, 200 trees, `v1.6.4`)** | **0.810** | **96.2%** | **58.9%** | **Expanded 1,099-text corpus (`+170` A1/C1/C2 passages) + inverse-frequency weights (`p=1.0`) & Macro-Recall cutpoints (`Exact 55.1%`, `MAE 0.487`; `30–80w` MAE `0.376`)** |

- **Key Modeling Upgrades (`v1.6.0` → `v1.6.4`):**
  1. **Maas Index ($a^2 = \frac{\log N - \log V}{\log^2 N}$):** Replaces Guiraud TTR ($V / \sqrt{N}$), removing the $\sqrt{N}$ length bias on short 30–80 word snippets.
  2. **Compound Constituent Zipf Lookup:** Feeds `splitCompound` minimum constituent Zipf scores into `p10_zipf` and `rare_word_ratio`.
  3. **Proper-Noun OOV Guard:** Excludes unlisted mid-sentence capitalized tokens (`Den`, `Haag`) from `rare_nt2_oov_ratio`.
  4. **Tail-Class Expansion & Inverse-Frequency Weighting (`v1.6.4`):** Supplements the 929 ELG texts with 170 verified tail passages (`+60` A1, `+50` C1, `+60` C2) and normalized inverse-frequency sample weights (`p=1.0`), lifting tail recall to **75% (A1) / 64% (C1) / 68% (C2)** and cutting `30–80w` MAE to **0.376**.

![OOF SHAP Beeswarm](logs/shap_beeswarm.png)

### Project Structure
```text
├── web/                  # Static production bundle (deployed to GitHub Pages)
│   ├── index.html
│   ├── style.css
│   ├── app.js            # UI controller, batched ONNX WASM inference & Anki/CSV export
│   ├── features.js       # Shared Dutch tokenizer, separable-verb & compound engine, 11-feature extractor
│   ├── worker.js         # Off-main-thread Web Worker for token annotation, sentence scoring & lookups
│   ├── sw.js             # Hybrid network-first / cache-first PWA Service Worker
│   ├── manifest.json     # Standalone PWA install metadata
│   ├── icon.svg          # Vector app icon (plus icon-192.png & icon-512.png)
│   ├── dictionary.json   # 128,713 compressed lemma/inflection tuples, multi-sense glosses, Zipf & NT2Lex levels
│   ├── leesniveau_model.onnx
│   └── model_meta.json   # Calibrated thresholds, feature importances & per-CEFR [p25, p50, p75] profiles
├── scripts/              # Shared NLP/modeling modules, dictionary builders, SHAP diagnostics & ONNX export
├── tests/                # Pytest Python ↔ Node.js parity, homograph, dictionary & version-lockstep suite
├── logs/                 # 5-fold CV learning curves, confusion matrix, SHAP plots & error audit
└── .github/workflows/    # Automated pytest gate and GitHub Pages deployment
```

</details>

## Contributing
LeesNiveau is free and open-source. Feel free to open an Issue for bugs or quirky Dutch definitions, or fork the repo and submit a Pull Request. Run `pytest -v` before opening a PR to verify dictionary and Python/JS parity checks.

## License & Data Attributions

- **Source Code (`scripts/`, `tests/`, `web/*.html`, `web/*.css`, `web/*.js`):** Released under the [MIT License](LICENSE).
- **Compiled Data & Model Artifacts (`web/dictionary.json`, `web/leesniveau_model.onnx`):** Distributed for **non-commercial use only**, subject to the respective licenses of the upstream datasets below. Raw training and lexicon files are not redistributed in this repository.

### Third-Party Datasets
- **NT2Lex (Lexical CEFR Levels):** Tack, A., François, T., Desmet, P., & Fairon, C. (2018). *NT2Lex: A CEFR-Graded Lexical Resource for Dutch as a Foreign Language Linked to Open Dutch WordNet.* BEA 2018. Available via [CENTAL / UCLouvain](https://cental.uclouvain.be/cefrlex/nt2lex/) under **CC BY-NC-SA 4.0**.
- **Wiktionary via kaikki.org (Definitions & Inflections):** Derived from English Wiktionary contributors via [kaikki.org](https://kaikki.org/) (`wiktextract`, Ylonen, 2022) under **CC BY-SA 4.0** / **GFDL**.
- **wordfreq (Zipf Word Frequencies):** Speer, R. (2022). *rspeer/wordfreq*. Code licensed under **Apache 2.0**; frequency data redistributed under **CC BY-SA 4.0**. Credits include the **SUBTLEX** authors (SUBTLEX is freely available data).
- **ELG Dutch CEFR Dataset (Model Training Corpus):** Sourced from EDIA / European Language Grid via [UniversalCEFR/elg_cefr_nl](https://huggingface.co/datasets/UniversalCEFR/elg_cefr_nl) under **CC BY-NC 4.0** (non-commercial, academic/research use).
- **Additional Tail-Class Dutch Corpora (`data/extra_cefr_nl.json`):** Simplified A1 passages sampled from [UWV/Leesplank_NL_wikipedia_simplifications](https://huggingface.co/datasets/UWV/Leesplank_NL_wikipedia_simplifications), C1 parliamentary resolutions from [vGassen/Dutch-European-Parliament-Adopted-Texts](https://huggingface.co/datasets/vGassen/Dutch-European-Parliament-Adopted-Texts), and C2 Dutch statutory texts from [vGassen/Dutch-Basisbestandwetten-Legislation-Laws-XML-Clean](https://huggingface.co/datasets/vGassen/Dutch-Basisbestandwetten-Legislation-Laws-XML-Clean).