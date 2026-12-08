# LeesNiveau — Zero-Backend Dutch CEFR Readability Grader

**[Try the Live App](https://devimisra.github.io/leesniveau/)** · 100% client-side (no text leaves your browser)

**LeesNiveau** estimates the CEFR reading level (**A1–C2**) of Dutch text entirely in the browser using **WebAssembly (ONNX Runtime Web)**, a dedicated **Web Worker**, and a 128k-entry client-side lexical dictionary—no backend server, API keys, or external NLP runtime required.

## Key Features
- **100% Client-Side Inference & Offline PWA:** Extracts 11 deterministic syntactic and lexical features in vanilla JavaScript with bit-exact parity against Python training, runs a compact `XGBRegressor` ONNX model locally, offloads annotation to a Web Worker, and caches assets via a network-first Service Worker (`v1.6.6`).
- **L2 Curriculum + Native Frequency Signals:** Combines **NT2Lex** textbook CEFR levels (Tack et al., 2018) with multi-sense **Wiktionary** glosses (`kaikki.org`), separable-verb (`scheidbare werkwoorden`) clause reconstruction, compound constituent Zipf decomposition, and `wordfreq` Zipf scores.
- **Explainable Predictions ("Why this level?"):** Compares the passage's sentence length, long-word ratio, length-invariant Maas lexical repetition ($a^2$), Zipf tail frequency, and mean NT2Lex level against empirical medians and interquartile ranges (`p25–p75`) for the predicted CEFR band, alongside borderline boundary detection (`±0.15`).
- **Interactive Reader & `i + 1` Vocabulary Study:** Click any word for a floating definition tooltip (resolving inflections, separable verbs, and unlisted compounds like `industriestrategie` → `industrie + strategie`), set your target CEFR level (`A1`–`B2`) or filter individual **A1–C1** and **Rare / Compound** bands directly above the text, upload `.txt` / `.md` / `.srt` files, and export focused study decks to **Anki (`.tsv`)** or **`.csv`**.
- **Long-Text Section Grading:** Protects common Dutch abbreviations (`o.a.`, `bijv.`, `d.w.z.`) and chunks texts exceeding 350 words into ~200-word sections—displaying per-section CEFR badges alongside a word-weighted overall grade.

## Modeling & Diagnostic Highlights
Evaluated via 5-fold Stratified Cross-Validation on 929 deduplicated CEFR-graded Dutch reference texts (`local_elg_cefr_nl`, after collapsing duplicate passages and filtering contradictory multi-band labels):

| Model Configuration | 5-Fold QWK | Adj(±1) | Macro Recall | Notes |
| :--- | :---: | :---: | :---: | :--- |
| Baseline `XGBClassifier` (9 features, spaCy) | 0.552 | 86.4% | 41.3% | Training–serving POS skew |
| `XGBRegressor` + NT2Lex (15 features, 250 trees) | **0.618** | **92.2%** | **43.9%** | Correlated ratio cancellation on short pastes |
| `XGBRegressor` (Pruned 10 features, 200 trees) | 0.601 | 91.7% | 43.2% | Guiraud TTR + 200-tree cap |
| `XGBRegressor` (11 features, 200 trees, `v1.5.2`) | 0.608 | **92.7%** | 43.2% | Separable verbs, split OOV ratios & Nelder-Mead cutpoints (`MAE 0.612`) |
| `XGBRegressor` (11 features, 200 trees, `v1.6.0`)** | **0.598** | **91.5%** | **42.9%** | **Length-invariant Maas $a^2$, compound Zipf lookup & proper-noun OOV guard (`MAE 0.639`; `30–80w` MAE `0.543`)** |
| `XGBRegressor` (11 features, 200 trees, `v1.6.1`)** | **0.620** | **96.3%** | **43.9%** | **Deduplicated corpus + derivational/compound NT2Lex inheritance, Maas $a^2$ & proper-noun guard (`Exact 53.8%`, `MAE 0.498`)** |
| **Current `XGBRegressor` (11 features, 200 trees, `v1.6.2`)** | **0.624** | **97.0%** | **44.1%** | **Deduplicated corpus + multi-sense & derivational/compound NT2Lex inheritance, Maas $a^2$ (`Exact 55.4%`, `MAE 0.476`)** |

- **Feature Evolution (`v1.5.1` → `v1.6.0`):** Out-of-fold SHAP analysis (`logs/shap_beeswarm.png`) showed that raw `ttr` had an inverted negative slope because A1 training texts are shorter (~97 words vs. ~210 words for A2–C2), while correlated ratios (`nt2_b2plus_ratio`, `avg_zipf`) acted as fragile cancellation terms. Capping trees at 200 (matching the validation RMSE plateau in `logs/learning_curves.png`), adding clause-level separable verb reconstruction, and splitting `nt2_oov_ratio` into `rare_nt2_oov_ratio` and `common_nt2_oov_ratio` stabilized paragraph-level scoring. In **`v1.6.0`**, three targeted upgrades eliminate short-snippet length bias:
  1. **Maas Index ($a^2 = \frac{\log N - \log V}{\log^2 N}$):** Replaces Guiraud TTR ($V / \sqrt{N}$), removing the $\sqrt{N}$ diversity ceiling on dense 30–60 word snippets.
  2. **Compound Constituent Zipf Frequency:** Feeds `splitCompound` minimum constituent Zipf scores into `validZipf` so unlisted Dutch compounds (`industriestrategie`, `toeleveringsketens`) register in `p10_zipf` and `rare_word_ratio`.
  3. **Proper-Noun OOV Guard:** Excludes unlisted mid-sentence capitalized tokens (`Den`, `Haag`) from `rare_nt2_oov_ratio` so names and places do not inflate lexical difficulty.

![OOF SHAP Beeswarm](logs/shap_beeswarm.png)

## Project Structure
```text
├── web/                  # Static production bundle (deployed to GitHub Pages)
│   ├── index.html
│   ├── style.css
│   ├── app.js            # UI controller, batched ONNX WASM inference & Anki/CSV export
│   ├── features.js       # Shared Dutch tokenizer, separable-verb & compound engine, 11-feature extractor
│   ├── worker.js         # Off-main-thread Web Worker for token annotation, IQR breakdown & word lookups
│   ├── sw.js             # Network-first PWA Service Worker with offline cache fallback
│   ├── dictionary.json   # 128,713 compressed lemma/inflection tuples, Zipf & NT2Lex levels
│   ├── leesniveau_model.onnx
│   └── model_meta.json   # Calibrated thresholds, feature importances & per-CEFR [p25, p50, p75] profiles
├── scripts/              # Offline dictionary build, benchmarking, SHAP analysis & ONNX export
├── tests/                # Pytest Python ↔ Node.js parity, homograph & dictionary integrity suite (CI gate)
├── logs/                 # 5-fold CV learning curves, confusion matrix, SHAP plots & error audit
└── .github/workflows/    # Automated pytest gate and GitHub Pages deployment
```

## Local Development & Testing
```bash
conda activate dutch_tool
pytest -v                                        # Verify Python ↔ JS parity, ONNX inference & dictionary invariants
cd scripts && python analyze_features.py && cd .. # Regenerate 5-fold CV metrics & logs/*.png diagnostic plots
python -m http.server 8000 -d web                # Serve locally at http://localhost:8000
```

## License & Data Attributions

- **Source Code (`scripts/`, `tests/`, `web/*.html`, `web/*.css`, `web/*.js`):** Released under the [MIT License](LICENSE).
- **Compiled Data & Model Artifacts (`web/dictionary.json`, `web/leesniveau_model.onnx`):** Distributed for **non-commercial use only**, subject to the respective licenses of the upstream datasets below. Raw training and lexicon files are not redistributed in this repository.

### Third-Party Datasets
- **NT2Lex (Lexical CEFR Levels):** Tack, A., François, T., Desmet, P., & Fairon, C. (2018). *NT2Lex: A CEFR-Graded Lexical Resource for Dutch as a Foreign Language Linked to Open Dutch WordNet.* BEA 2018. Available via [CENTAL / UCLouvain](https://cental.uclouvain.be/cefrlex/nt2lex/) under **CC BY-NC-SA 4.0**.
- **Wiktionary via kaikki.org (Definitions & Inflections):** Derived from English Wiktionary contributors via [kaikki.org](https://kaikki.org/) (`wiktextract`, Ylonen, 2022) under **CC BY-SA 4.0** / **GFDL**.
- **wordfreq (Zipf Word Frequencies):** Speer, R. (2022). *rspeer/wordfreq*. Code licensed under **Apache 2.0**; frequency data redistributed under **CC BY-SA 4.0**. Credits include the **SUBTLEX** authors (SUBTLEX is freely available data).
- **ELG Dutch CEFR Dataset (Model Training Corpus):** Sourced from EDIA / European Language Grid via [UniversalCEFR/elg_cefr_nl](https://huggingface.co/datasets/UniversalCEFR/elg_cefr_nl) under **CC BY-NC 4.0** (non-commercial, academic/research use).