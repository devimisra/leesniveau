import {
  splitSentences,
  extractFeaturesFromSentences,
  buildChunks,
  classifyResolvedEntry,
  findSeparableMatches,
  resolveEntry,
  resolveInflectedUi,
  splitCompound,
  applyThresholds,
  getBorderlineNote,
  scoreToBarPercent,
  LONG_TEXT_WORD_LIMIT
} from "./features.js?v=1.6.6";

let dictionary = null;
let modelMeta = null;

const EXPLAIN_SPECS = [
  {
    key: "avg_sent_len",
    idx: 0,
    label: "Sentence length",
    higherIsHarder: true,
    fmt: v => `${v.toFixed(1)} words`
  },
  {
    key: "long_word_ratio",
    idx: 4,
    label: "Long words (10+ chars)",
    higherIsHarder: true,
    fmt: v => `${(v * 100).toFixed(1)}%`
  },
  {
    key: "maas_a2",
    idx: 5,
    label: "Lexical repetition (Maas a² · lower = richer)",
    higherIsHarder: false,
    fmt: v => v.toFixed(4)
  },
  {
    key: "p10_zipf",
    idx: 6,
    label: "10th-percentile Zipf freq",
    higherIsHarder: false,
    fmt: v => v.toFixed(2)
  },
  {
    key: "rare_word_ratio",
    idx: 7,
    label: "Low-frequency words (Zipf < 4)",
    higherIsHarder: true,
    fmt: v => `${(v * 100).toFixed(1)}%`
  },
  {
    key: "nt2_mean_first",
    idx: 8,
    label: "Mean NT2Lex word level (0=A1 .. 4=C1)",
    higherIsHarder: true,
    fmt: v => v.toFixed(2)
  }
];

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function resolveWithUiFallback(rawWord) {
  const direct = resolveEntry(dictionary, rawWord);
  if (direct && direct.d) return direct;

  const inflected = resolveInflectedUi(dictionary, rawWord);
  if (inflected && inflected.d) {
    return {
      ...inflected,
      c: inflected.c !== null && inflected.c !== undefined ? inflected.c : (direct?.c ?? null)
    };
  }

  return direct;
}

function renderAnnotatedText(rawText) {
  const sentClauseLists = splitSentences(rawText);
  const flatClauseWords = [];

  for (const clauses of sentClauseLists) {
    for (const clauseWords of clauses) {
      const sepMap = findSeparableMatches(clauseWords, dictionary);
      for (let i = 0; i < clauseWords.length; i++) {
        flatClauseWords.push({
          word: clauseWords[i],
          sep: sepMap.get(i) || null
        });
      }
    }
  }

  const vocabMap = new Map();
  let ptr = 0;

  const html = rawText.replace(/[A-Za-zÀ-ÖØ-öø-ÿ]+(?:['’'-][A-Za-zÀ-ÖØ-öø-ÿ]+)*/g, token => {
    const normToken = token.replace(/’/g, "'");
    let sep = null;
    if (ptr < flatClauseWords.length && flatClauseWords[ptr].word === normToken) {
      sep = flatClauseWords[ptr].sep;
      ptr++;
    }

    const resolved = sep ? sep.resolved : resolveWithUiFallback(token);
    const vocabInfo = classifyResolvedEntry(resolved, token, dictionary, modelMeta);
    const sepAttr = sep ? ` data-sep="${escapeHtml(sep.resolved.lemma)}"` : "";

    if (vocabInfo) {
      if (!vocabMap.has(vocabInfo.key)) {
        vocabMap.set(vocabInfo.key, vocabInfo);
      }
      return `<span class="word-token hl hl-${vocabInfo.cssKey}" data-word="${escapeHtml(token)}" data-cefr-rank="${vocabInfo.cefrRank}"${sepAttr}>${escapeHtml(token)}</span>`;
    }
    return `<span class="word-token" data-word="${escapeHtml(token)}"${sepAttr}>${escapeHtml(token)}</span>`;
  });

  const vocabItems = Array.from(vocabMap.values()).sort((a, b) => a.sortRank - b.sortRank);
  return { annotatedHtml: html, vocabItems };
}

function buildWhyThisLevel(features, predLabel) {
  const profile = modelMeta?.feature_profiles?.[predLabel];
  if (!profile || !Array.isArray(features)) return [];

  const importances = modelMeta?.feature_importance || {};

  return EXPLAIN_SPECS.map(spec => {
    const val = features[spec.idx];
    const bounds = profile[spec.key];
    if (!bounds) return null;
    const [p25, p50, p75] = bounds;

    let status = "typical";
    let statusLabel = `Typical for ${predLabel}`;
    if (val < p25) {
      status = spec.higherIsHarder ? "easier" : "harder";
      statusLabel = spec.higherIsHarder ? `Below ${predLabel} range` : `Harder than typical ${predLabel}`;
    } else if (val > p75) {
      status = spec.higherIsHarder ? "harder" : "easier";
      statusLabel = spec.higherIsHarder ? `Above ${predLabel} range` : `Easier than typical ${predLabel}`;
    }

    return {
      key: spec.key,
      label: spec.label,
      valueText: spec.fmt(val),
      medianText: spec.fmt(p50),
      rangeText: `${spec.fmt(p25)} – ${spec.fmt(p75)}`,
      status,
      statusLabel,
      importance: importances[spec.key] ?? 0
    };
  })
    .filter(Boolean)
    .sort((a, b) => b.importance - a.importance);
}

function formatEntryTag(entry, nt2Labels, extraLabel = null) {
  const lvl = entry.c !== null && entry.c !== undefined ? nt2Labels[entry.c] : null;
  const parts = [];
  if (lvl) parts.push(lvl);
  if (extraLabel) parts.push(extraLabel);
  if (entry.z > 0) parts.push(`Zipf ${entry.z}`);
  if (!parts.length) parts.push("Lexical entry");
  return parts.join(" · ");
}

function getWordLookupInfo(rawWord, sepLemma = null) {
  const nt2Labels = modelMeta?.nt2_levels || ["A1", "A2", "B1", "B2", "C1"];

  if (sepLemma) {
    const sepResolved = resolveWithUiFallback(sepLemma);
    if (sepResolved) {
      const meaning =
        sepResolved.d ||
        splitCompound(dictionary, sepLemma)?.d ||
        "NT2Lex verb (no English gloss available)";
      return {
        lemma: sepResolved.lemma,
        tag: formatEntryTag(sepResolved, nt2Labels, "separable verb"),
        meaning
      };
    }
  }

  const direct = resolveEntry(dictionary, rawWord);
  if (direct && direct.d) {
    return {
      lemma: direct.lemma,
      tag: formatEntryTag(direct, nt2Labels),
      meaning: direct.d
    };
  }

  const inflected = resolveInflectedUi(dictionary, rawWord);
  if (inflected && inflected.d) {
    const merged = {
      ...inflected,
      c: inflected.c !== null && inflected.c !== undefined ? inflected.c : (direct?.c ?? null)
    };
    return {
      lemma: merged.lemma,
      tag: formatEntryTag(merged, nt2Labels),
      meaning: merged.d
    };
  }

  const compound = splitCompound(dictionary, rawWord);
  if (compound && compound.d) {
    const merged = {
      ...compound,
      c: direct?.c ?? null
    };
    return {
      lemma: compound.lemma,
      tag: formatEntryTag(merged, nt2Labels, "Compound"),
      meaning: compound.d
    };
  }

  if (direct) {
    return {
      lemma: direct.lemma,
      tag: formatEntryTag(direct, nt2Labels),
      meaning: "NT2Lex vocabulary (no English gloss available)"
    };
  }

  return {
    lemma: rawWord.toLowerCase(),
    tag: "Unlisted / OOV",
    meaning: "Not found in Wiktionary or NT2Lex"
  };
}

self.onmessage = event => {
  const { type, id, payload } = event.data;

  if (type === "INIT") {
    dictionary = payload.dictionary;
    modelMeta = payload.modelMeta;
    self.postMessage({ type: "INIT_DONE", id });
    return;
  }

  if (type === "ANALYZE") {
    const { text, rawScores } = payload;
    const thresholds = modelMeta.thresholds;
    const labels = modelMeta.labels;
    const sentClauseLists = splitSentences(text);
    const overallExtraction = extractFeaturesFromSentences(sentClauseLists, dictionary, modelMeta);

    if (!overallExtraction) {
      self.postMessage({ type: "ANALYZE_RESULT", id, payload: { empty: true } });
      return;
    }

    const totalWords = overallExtraction.stats.numWords;
    let finalScore = rawScores[0];
    let chunkSummary = null;

    if (totalWords > LONG_TEXT_WORD_LIMIT) {
      const chunks = buildChunks(sentClauseLists);
      if (chunks.length > 1) {
        const chunkScores = chunks.map((_, idx) => rawScores[idx + 1] ?? rawScores[0]);
        const totalChunkWords = chunks.reduce((sum, c) => sum + c.words, 0) || 1;
        finalScore =
          chunks.reduce((sum, c, idx) => sum + chunkScores[idx] * c.words, 0) / totalChunkWords;
        chunkSummary = {
          chunkCount: chunks.length,
          levelDistribution: chunkScores.map(s => labels[applyThresholds(s, thresholds)])
        };
      }
    }

    const predIdx = applyThresholds(finalScore, thresholds);
    const predLabel = labels[predIdx];
    const borderlineNote = getBorderlineNote(finalScore, thresholds, labels);
    const markerPercent = scoreToBarPercent(finalScore, thresholds);
    const { annotatedHtml, vocabItems } = renderAnnotatedText(text);
    const whyDrivers = buildWhyThisLevel(overallExtraction.features, predLabel);

    self.postMessage({
      type: "ANALYZE_RESULT",
      id,
      payload: {
        empty: false,
        predLabel,
        scoreText: `raw score: ${finalScore.toFixed(2)} / 5.00${borderlineNote}`,
        markerPercent,
        stats: overallExtraction.stats,
        chunkSummary,
        annotatedHtml,
        vocabItems,
        whyDrivers
      }
    });
    return;
  }

  if (type === "LOOKUP_WORD") {
    const info = getWordLookupInfo(payload.word, payload.sepLemma || null);
    self.postMessage({ type: "LOOKUP_RESULT", id, payload: info });
  }
};