# LeesNiveau | Dutch reading levels and vocabulary

**[Open LeesNiveau](https://devimisra.github.io/leesniveau/)** · Free · No account needed · Works offline after setup

Check the reading level of a Dutch text (A1–C2), look up words in context and turn your study list into Anki flashcards. Your text stays in your browser.

## Try it with a Dutch news article

1. **Open a sample.** Choose **B1–B2 (Nieuws)** to see the reading level and highlighted words. You can also paste your own text and click **Grade Text**, or drop in a `.txt`, `.md` or `.srt` file.
2. **Choose what to study.** Under **Annotated Text**, set **Your level** to your current Dutch level (A1–B2). For example, choose **A2** to focus on B1 and above. This changes which words you see highlighted. The article’s score stays the same.
3. **Click a word.** Try *Den* or *Haag* in the last sentence. Both open *Den Haag* (“The Hague”). Choose **+ Pin to Study List** to keep it across filters. Use **×** to remove a word.
4. **Save your list.** Under **Study Vocabulary**, choose **Anki deck (.apkg)** and open the downloaded file in Anki. For a spreadsheet, choose **Export CSV** or **Export TSV**.

**Export before you switch texts.** Regrading the same text keeps your pins and removals. Grading a different text, choosing **Clear** or reloading the page resets them.

![The news sample with highlighted words, the English meaning of Den Haag and the study list with Anki, TSV and CSV downloads](assets/screenshot2.png)

## Questions about using LeesNiveau

Aim for **50 words or more** for a reading estimate. You can still look up words and make flashcards from shorter passages. English meanings depend on context and can be wrong, so check the example sentence before studying a card.

<details>
<summary><strong>What does the reading level mean? Why is there a warning?</strong></summary>

The reading level estimates the difficulty of the **text** on the CEFR scale, from A1 (beginner) to C2 (proficient). It doesn’t assess your Dutch. Open **Why this level?** to see how the passage compares with typical texts at that level.

- **Short sample** means the passage has 20–49 words. Try adding another paragraph. The 49-word sample below gets a B2 estimate and a warning.
- **Dictionary coverage** is the share of words the dictionary recognizes, including repeated words and inflected forms. Names and specialist terms can lower it. In the example, 44 of 49 words match, giving 90% coverage.
- **No reading estimate** appears if the text has fewer than 20 words, coverage is below 40% or the text appears to be mostly in another language.
- **Borderline** means the score is close to the boundary between two levels. For longer texts, compare the section levels to find easier or harder stretches.

![A 49-word news article with a B2 reading estimate, short-sample warning and 90% dictionary coverage](assets/screenshot1.png)

</details>

<details>
<summary><strong>How do I find phrases, names and different meanings of a word?</strong></summary>

Choose **Show all (A1+)** or **Phrases & abbreviations** for expressions such as *Tweede Kamer* and *AVG* that have no CEFR label. Recognized names appear in your study list only if you pin them.

| Try this | What to look for |
| --- | --- |
| *In Dieren wonen veel dieren.* | Click *Dieren* for the town and *dieren* for “animals”. The base form is *dier*. |
| *Ik heb zin in koffie. Ik lees een lange zin.* | The first *zin* belongs to *zin hebben in* (“to feel like”). The second means “sentence”. |
| *Ik zit op de bank. De bank geeft rente op mijn spaargeld.* | The study list keeps the two meanings of *bank* with their own examples. The Anki deck and TSV label them *bank (1)* and *bank (2)*. |
| *De minister stelde het besluit uit.* | Look for the separable verb *uitstellen* (“to postpone”). |
| *industriestrategie* | Look for the compound parts *industrie* and *strategie*. |

In the news sample, click *lopen*, *vertraging* or *op* for *vertraging oplopen* (“to experience a delay”). Where available, the popup also shows the base form and how common a word is.

You can also use the arrow keys **←** and **→** to move between words, **Enter** to open a lookup and **Escape** to close it.

</details>

<details>
<summary><strong>What goes into my Anki deck or spreadsheet?</strong></summary>

All three downloads include the words currently visible in **Study Vocabulary**, including pinned words. The file contains your example sentences, so review them before sharing it.

| Choose | What you get |
| --- | --- |
| **Anki deck (.apkg)** | Ready-to-study flashcards. The Dutch word or phrase goes on the front. The back shows the English meaning, vocabulary label and original sentence. |
| **Export CSV** | Spreadsheet columns for the label, Dutch word, English meaning and sentence. |
| **Export TSV** | Tab-separated columns for the Dutch word, English meaning, label and sentence. Useful if you have your own Anki note type. |

Open `leesniveau_vocab.apkg` in Anki or use **File → Import** in Anki Desktop. Your cards appear in the **LeesNiveau** deck with tags such as `A2`, `Rare` and `Compound`. No field mapping is needed. If you use TSV instead, Anki’s Basic note type only has front and back fields.

Re-exporting the same sense and sentence preserves the identifier used by [Anki’s package importer](https://docs.ankiweb.net/importing/packaged-decks.html). A different example sentence creates a separate note. If you’ve edited cards in Anki, review the update options when importing again.

</details>

<details>
<summary><strong>How do I use it offline?</strong></summary>

Open [LeesNiveau](https://devimisra.github.io/leesniveau/) while connected to the internet. Wait until the bottom of the page says **Available offline**. You can then reopen the app in the same browser, grade passages and export decks without a connection.

To get an update, open the app online. Once the update has downloaded, close all LeesNiveau tabs and reopen the app.

</details>

## How it works

The app estimates reading difficulty and suggests word meanings separately. In tests on **929 Dutch passages**, the model matched the reference level **51.2%** of the time and came within one level **95.5%** of the time. Treat the result as a guide, especially for very advanced or long texts.

<details>
<summary><strong>How vocabulary meanings are selected and checked</strong></summary>

The [vocabulary rules](web/context.js) use word order, nearby words and capitalization. Popups, the study list and exports use the same interpretation. The rules cover selected cases and can miss names or choose an unintended meaning.

### Fixed expression sources and review

The original 361 fixed expressions and English translations were AI-generated. An AI-assisted review checked the meanings against dictionaries, bilingual examples and usage guides. The [expression reference table](docs/expressions.md) records each gloss, its evidence and any limitations. It includes the additional idiom *een kind kan de was doen* (“it’s so easy anyone can do it”). The rail sense of *van spoor veranderen* has indirect support. The list still needs independent human review.

### C1 sample corrections in v1.11.1

Try **C1 (Beleid / Opinie)** with **Show all**. These changes affect vocabulary lookups and new exports. The dictionary used for scoring, the trained model and the C1 grade are unchanged.

| In the sample | What learners see | Reference |
| --- | --- | --- |
| *werd uitgegaan van* | Click *uitgegaan* or *van* for *uitgaan van* (“to assume”). The entry appears under **Phrases & abbreviations**. *Wij willen uitgaan* keeps the separate “go out” meaning. | [Wiktionary](https://en.wiktionary.org/wiki/uitgaan_van#Dutch) · [TaalTaal on *ervan uitgaan*](https://www.taaltaal.nl/knowledge/dutch/ervan-uitgaan-or-ervanuit-gaan) |
| *streng toezicht* | *Streng* means “strict” here. *Toezicht* keeps its own entry for “supervision, oversight”. In *een streng wol*, *streng* means “skein”. | [Mijnwoordenboek](https://www.mijnwoordenboek.nl/vertaal/EN/NL/strict) · [Van Dale via Academic](https://translate.academic.ru/skein/nl/en/) |
| *voor welvaart* | *Welvaart* shows “prosperity, welfare” without the verb conjugation. | [Wiktionary](https://en.wiktionary.org/wiki/welvaart#Dutch) |
| *buitenlandse overnames* | The study card shows the singular noun *overname* (“takeover”) without the verb conjugation. | [WikiWoordenboek](https://nl.wiktionary.org/wiki/overname) |

These checks cover selected constructions. The [vocabulary tests](tests/vocabulary.mjs) compare contrasting uses, and the [browser tests](tests/browser.cjs) check the sample in popups and Anki, TSV and CSV downloads. Previously downloaded files stay unchanged. A corrected sense can create a new Anki note when you import again.

</details>

<details>
<summary><strong>How the app calculates a reading level</strong></summary>

The Web Worker loads the dictionary and the bundled ONNX Runtime Web 1.19.2 WASM backend. It tracks sentence positions for highlights and study examples, resolves separable verbs once and extracts eleven features. The displayed count includes conjunctions and individual words of separable verbs. The model treats conjunctions as clause boundaries and combines recognized verb pairs, so its token count can differ.

The [passage checks](web/quality.js) run locally before scoring. Dictionary coverage excludes inferred compounds and contextual interpretations. The language check compares Dutch word cues with English, German, French, Spanish, Italian and Portuguese cues and checks for predominantly non-Latin writing. Short, mixed or unfamiliar texts can fool it.

The app flags estimates for 20–49 words, coverage below 75%, mixed languages or fewer than five distinct words. These thresholds are practical guidelines. They do not measure the probability of a correct prediction.

Passages over 350 words are grouped into sections of roughly 200 words. The worker grades the sections in one batch, averages raw scores by word count and applies the CEFR cutpoints. The explanation compares whole-passage statistics with profiles from ELG reference texts.

</details>

<details>
<summary><strong>How accurate is the model? Evaluation results and limitations</strong></summary>

### Model 1.7.0 evaluation

Five outer folds evaluate **929 deduplicated ELG texts**. Passages with the same document title or word-trigram TF-IDF cosine similarity above 0.80 are grouped together. Four inner folds choose the inverse-frequency weighting and calibrate cutpoints from out-of-fold predictions. The final model uses 200 trees and a weight exponent of 0.75. Its cutpoints are recorded in [model metadata](web/model_meta.json).

The additional 60 A1, 50 C1 and 60 C2 examples were assigned by source and linguistic selection rules. They are used only for training. Previous releases included these rule-labeled examples in the reported 1,099-text benchmark, so the former 0.810 kappa and the results below measure different validation populations.

| Metric on held-out ELG folds | Result |
| --- | ---: |
| Quadratic weighted kappa | 0.626 |
| Exact CEFR level | 51.2% |
| Within one level | 95.5% |
| Macro recall | 45.9% |
| Mean absolute error in levels | 0.534 |

Training checks Python and JavaScript features on every passage at float32 precision. Evaluation uses the same section boundaries and score weighting as the browser. The reference corpus contains only 12 C2 examples and one passage longer than 350 words. Treat these estimates cautiously, especially for long documents and advanced levels.

![OOF SHAP Beeswarm](logs/shap_beeswarm.png)

</details>

<details>
<summary><strong>Why we use XGBoost</strong></summary>

LeesNiveau prioritizes a small offline download and avoiding estimates that miss by two or more CEFR levels. XGBoost can learn how the eleven reading features interact, such as how sentence length and vocabulary difficulty combine. Its regression model produces a continuous score that the app maps to the ordered A1–C2 levels using calibrated cutpoints.

An exploratory comparison repeated the grouped evaluation described in the model results with three different fold assignments (seeds 42, 123 and 777). Both models used the same features and 929 reference texts. The percentages below average all three runs, while the published single-run results use seed 42 alone.

| Model | Exact level | Within one level | ONNX model size |
| --- | ---: | ---: | ---: |
| XGBoost (200 trees) | 50.6% | 95.6% | 166 KiB |
| Extra Trees (120 trees) | 52.6% | 95.2% | 2.40 MiB |

Extra Trees matched the exact level more often. We kept XGBoost because its model file was about 15 times smaller and it performed similarly within one level. An independent set of graded Dutch texts would help establish whether the difference in exact accuracy holds for new material.

</details>

## Contributing

Found a confusing translation? [Report an issue](https://github.com/devimisra/leesniveau/issues) with a short Dutch example, the word you clicked and the meaning you expected. Please remove any private details. Code contributions are welcome too.

<details>
<summary><strong>Run the app on your computer</strong></summary>

To run a local copy, use Git and Python 3. No extra Python packages are needed for the app itself.

```bash
git clone https://github.com/devimisra/leesniveau.git
cd leesniveau
python3 -m http.server 8000 -d web
```

Then open [http://localhost:8000](http://localhost:8000) in your browser. Press `Ctrl + C` in the terminal to stop the server.

</details>

<details>
<summary><strong>Run the tests and check vocabulary changes</strong></summary>

Use Python 3.11 and Node.js 20. The browser test uses a locally installed Google Chrome and a temporary localhost server. It checks downloaded Anki packages using Python’s built-in ZIP and SQLite modules. Set `PYTHON` to your Python executable if `python3` is unavailable.

```bash
python3 -m venv .venv
source .venv/bin/activate          # Windows users can run .venv\Scripts\activate
python -m pip install -r requirements.txt
npm ci
python -m pytest -q
python scripts/verify_presets.py
npm test
npm run test:browser
```

The lightweight Python requirements skip the training-only tests. Install the training requirements to run the full suite. No dataset downloads are needed for tests.

Before opening a pull request, run `pytest -v` and `npm test`. The [vocabulary tests](tests/vocabulary.mjs) flag unresolved “synonym of” entries at all curriculum levels and check whether A1–A2 place and surname definitions can become automatic study cards. Add a sentence with the intended meaning and a contrasting use when fixing an ambiguity.

When changing a fixed expression, check the intended sense in context, update both `web/expressions.js` and its reference row, then run `npm test`. The tests check lookup behavior and whether the reference table matches the app. A passing test cannot establish translation accuracy.

For split verbs or meanings that depend on nearby words, update `web/context.js`. The grading thresholds for length and dictionary coverage have boundary tests in `tests/quality.mjs`.

</details>

<details>
<summary><strong>Rebuild the dictionary, train the model and reproduce the results</strong></summary>

```bash
python -m pip install -r requirements-train.txt
python scripts/download_data.py
python scripts/build_extra_corpus.py
python scripts/train_model.py
python scripts/analyze_features.py
python scripts/verify_presets.py
```

These commands use the shipped dictionary. To rebuild it, place the Dutch Wiktionary JSONL and NT2Lex CGN TSV at `data/kaikki.org-dictionary-Dutch.jsonl` and `data/NT2Lex-CGN-v01.tsv`, then run `python scripts/build_dict.py` **before** collecting supplemental texts or training. The builder regenerates `web/dictionary.json` and `web/context-data.js` together. It uses part of speech and case to distinguish ordinary inflections from names, follows dictionary cross-references and applies reviewed English meanings from `scripts/learner_glosses.py`. The separate enrichment entry point also rebuilds from source so inherited levels never seed another pass.

To refresh the bundled language cues, run `python scripts/build_language_hints.py` with the training dependencies installed. It filters the 2,500 most frequent words per language for distinctive forms and writes `web/language-data.js`.

For a context-only refresh, run `python scripts/build_context.py` against the same dump. Changing the compiled dictionary also changes the training fingerprint, so rerun training before regenerating model diagnostics.

The ELG download pins the source revision. The supplementary collector preserves previously collected passages and fills missing quotas from remote shards. Those shards can change. Keep the local data snapshot to reproduce a particular training run. Training writes the selected configuration and corpus/dictionary fingerprint to `web/model_meta.json`. Diagnostics reuse `model/validation.npz` from that run and reject mismatched data.

</details>

<details>
<summary><strong>Project structure and offline release files</strong></summary>

```text
├── web/                  # Static production bundle (deployed to GitHub Pages)
│   ├── index.html
│   ├── style.css
│   ├── app.js            # UI state, keyboard navigation and study exports
│   ├── anki-worker.js    # Local SQLite collection and Anki package creation
│   ├── features.js       # Shared Dutch tokenizer, separable-verb & compound engine, 11-feature extractor
│   ├── context.js        # Phrase matching and context-sensitive vocabulary hints
│   ├── context-data.js   # Generated place names, surnames and word forms
│   ├── expressions.js    # Everyday Dutch expressions and English meanings
│   ├── quality.js        # Length, language and dictionary coverage checks
│   ├── language-data.js  # Generated word lists for offline language checks
│   ├── worker.js         # Dictionary, batched ONNX inference, annotation and lookups
│   ├── sw.js             # Versioned offline installation and cache
│   ├── manifest.json     # Standalone PWA install metadata
│   ├── icon.svg          # Vector app icon (plus icon-192.png & icon-512.png)
│   ├── dictionary.json   # 128,714 compressed lemma/inflection tuples, multi-sense glosses, Zipf & NT2Lex levels
│   ├── leesniveau_model.onnx
│   └── model_meta.json   # Calibrated thresholds, feature importances & per-CEFR [p25, p50, p75] profiles
├── scripts/              # Shared NLP/modeling modules, dictionary builders, SHAP diagnostics & ONNX export
├── tests/                # Pytest Python ↔ Node.js parity, homograph, dictionary & version-lockstep suite
├── logs/                 # 5-fold CV learning curves, confusion matrix, SHAP plots & error audit
└── .github/workflows/    # Python, Node and Chrome checks and GitHub Pages deployment
```

The Service Worker (`v1.11.2`) caches the entire release, including the dictionary, model, JavaScript and WASM files. When changing deployed files, update the app version, cache name and versioned URLs together.

</details>

## License and credits

The source code is available under the [MIT License](LICENSE). The compiled dictionary and trained model are for **non-commercial use only**. The datasets and bundled libraries have their own licenses.

<details>
<summary><strong>Library licenses, data sources and acknowledgments</strong></summary>

- **Source Code (`scripts/`, `tests/`, `web/*.html`, `web/*.css`, `web/*.js`):** Released under the [MIT License](LICENSE). The generated datasets in `context-data.js` and `language-data.js` retain the data licenses below.
- The **bundled runtime** uses the [ONNX Runtime Web 1.19.2 files](web/vendor/) from the npm package's WASM distribution. See the [Microsoft license](web/vendor/LICENSE.txt) and [third-party notices](web/vendor/ThirdPartyNotices.txt).
- For **Anki exports**, the app bundles [sql.js 1.13.0](https://github.com/sql-js/sql.js/tree/v1.13.0) ([license](web/vendor/anki/sql.js-LICENSE.txt)) and [fflate 0.8.2](https://github.com/101arrowz/fflate/tree/v0.8.2) ([license](web/vendor/anki/fflate-LICENSE.txt)). The service worker caches them during setup. Only the Anki export worker loads them into memory.
- **Compiled Data & Model Artifacts (`web/dictionary.json`, `web/leesniveau_model.onnx`):** Distributed for **non-commercial use only**, subject to the respective licenses of the upstream datasets below. Raw training and lexicon files are not redistributed in this repository.

### Third-Party Datasets
- **NT2Lex (Lexical CEFR Levels):** Tack, A., François, T., Desmet, P., & Fairon, C. (2018). *NT2Lex: A CEFR-Graded Lexical Resource for Dutch as a Foreign Language Linked to Open Dutch WordNet.* BEA 2018. Available via [CENTAL / UCLouvain](https://cental.uclouvain.be/cefrlex/nt2lex/) under **CC BY-NC-SA 4.0**.
- **Wiktionary via kaikki.org (Definitions, inflections and generated context lists):** Derived from English Wiktionary contributors via [kaikki.org](https://kaikki.org/) (`wiktextract`, Ylonen, 2022) under **CC BY-SA 4.0** / **GFDL**.
- **wordfreq (Zipf word frequencies and generated language cues):** Speer, R. (2022). *rspeer/wordfreq*. Code licensed under **Apache 2.0**. Frequency data and the derived language lists are distributed under **CC BY-SA 4.0**. Credits include the **SUBTLEX** authors (SUBTLEX is freely available data).
- **ELG Dutch CEFR Dataset (Model Training Corpus):** Sourced from EDIA / European Language Grid via [UniversalCEFR/elg_cefr_nl](https://huggingface.co/datasets/UniversalCEFR/elg_cefr_nl). The dataset card lists **CC BY-NC 4.0**, while the individual records in the pinned snapshot say **CC BY-NC-SA 4.0**. Confirm the applicable terms with the provider before redistribution. See Breuker, M. (2023), [CEFR Labelling and Assessment Services](https://doi.org/10.1007/978-3-031-17258-8_16).
- **Supplemental training passages (`data/extra_cefr_nl.json`):** Simplified A1 passages sampled from [UWV/Leesplank_NL_wikipedia_simplifications](https://huggingface.co/datasets/UWV/Leesplank_NL_wikipedia_simplifications), C1 parliamentary resolutions from [vGassen/Dutch-European-Parliament-Adopted-Texts](https://huggingface.co/datasets/vGassen/Dutch-European-Parliament-Adopted-Texts), and C2 Dutch statutory texts from [vGassen/Dutch-Basisbestandwetten-Legislation-Laws-XML-Clean](https://huggingface.co/datasets/vGassen/Dutch-Basisbestandwetten-Legislation-Laws-XML-Clean).

</details>
