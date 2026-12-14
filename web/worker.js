import {
  splitSentences,
  extractFeaturesFromSentences,
  buildChunks,
  classifyResolvedEntry,
  findSeparableMatches,
  resolveWithUiFallback,
  splitCompound,
  applyThresholds,
  getBorderlineNote,
  scoreToBarPercent,
  escapeHtml,
  LONG_TEXT_WORD_LIMIT
} from "./features.js?v=1.6.21";

let dictionary = null;
let modelMeta = null;

const CEFR_DESCRIPTIONS = {
  A1: "Beginner",
  A2: "Elementary",
  B1: "Intermediate",
  B2: "Upper-Intermediate",
  C1: "Advanced",
  C2: "Mastery"
};

const WORD_LEVEL_LABELS = ["A1", "A2", "B1", "B2", "C1"];

function formatWordLevel(val) {
  const idx = Math.max(0, Math.min(4, Math.round(val)));
  return `${WORD_LEVEL_LABELS[idx]} (${val.toFixed(1)})`;
}

const EXPLAIN_SPECS = [
  {
    key: "avg_sent_len",
    idx: 0,
    label: "Average sentence length",
    higherIsHarder: true,
    fmt: v => `${v.toFixed(1)} words`
  },
  {
    key: "long_word_ratio",
    idx: 4,
    label: "Long words (10+ letters)",
    higherIsHarder: true,
    fmt: v => `${(v * 100).toFixed(1)}%`
  },
  {
    key: "rare_word_ratio",
    idx: 7,
    label: "Uncommon words",
    higherIsHarder: true,
    fmt: v => `${(v * 100).toFixed(1)}%`
  },
  {
    key: "nt2_mean_first",
    idx: 8,
    label: "Average word level",
    higherIsHarder: true,
    fmt: formatWordLevel
  }
];

function buildSentenceSpans(text) {
  const spans = [];
  const boundaryRe = /[.!?]+(?:\s+|$)|\r?\n+/g;
  let last = 0;
  let match;
  while ((match = boundaryRe.exec(text)) !== null) {
    const end = match.index + match[0].length;
    const cleanText = text.slice(last, end).replace(/\s+/g, " ").trim();
    if (cleanText) {
      spans.push({ start: last, end, cleanText });
    }
    last = end;
  }
  if (last < text.length) {
    const cleanText = text.slice(last).replace(/\s+/g, " ").trim();
    if (cleanText) {
      spans.push({ start: last, end: text.length, cleanText });
    }
  }
  return spans;
}

function renderAnnotatedText(rawText, sentClauseLists) {
  const sentenceSpans = buildSentenceSpans(rawText);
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
  let spanIdx = 0;

  const html = rawText.replace(
    /[A-Za-zÀ-ÖØ-öø-ÿ]+(?:['’-][A-Za-zÀ-ÖØ-öø-ÿ]+)*/g,
    (token, offset) => {
      const normToken = token.replace(/’/g, "'");
      let sep = null;
      if (ptr < flatClauseWords.length && flatClauseWords[ptr].word === normToken) {
        sep = flatClauseWords[ptr].sep;
        ptr++;
      }

      while (spanIdx < sentenceSpans.length - 1 && offset >= sentenceSpans[spanIdx].end) {
        spanIdx++;
      }
      const sourceSentence = sentenceSpans[spanIdx]?.cleanText || "";

      const resolved = sep ? sep.resolved : resolveWithUiFallback(dictionary, token);
      const vocabInfo = classifyResolvedEntry(resolved, token, dictionary, modelMeta);
      const sepAttr = sep ? ` data-sep="${escapeHtml(sep.resolved.lemma)}"` : "";

      if (vocabInfo) {
        if (!vocabMap.has(vocabInfo.key)) {
          vocabMap.set(vocabInfo.key, { ...vocabInfo, sentence: sourceSentence });
        }
        return `<span class="word-token hl hl-${vocabInfo.cssKey}" data-word="${escapeHtml(token)}" data-cefr-rank="${vocabInfo.cefrRank}" data-sent="${spanIdx}"${sepAttr}>${escapeHtml(token)}</span>`;
      }
      return `<span class="word-token" data-word="${escapeHtml(token)}" data-sent="${spanIdx}"${sepAttr}>${escapeHtml(token)}</span>`;
    }
  );

  const vocabItems = Array.from(vocabMap.values()).sort((a, b) => a.sortRank - b.sortRank);
  return {
    annotatedHtml: html,
    vocabItems,
    sentenceTexts: sentenceSpans.map(s => s.cleanText)
  };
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
      statusLabel =
        status === "easier"
          ? `Easier than typical ${predLabel}`
          : `Harder than typical ${predLabel}`;
    } else if (val > p75) {
      status = spec.higherIsHarder ? "harder" : "easier";
      statusLabel =
        status === "harder"
          ? `Harder than typical ${predLabel}`
          : `Easier than typical ${predLabel}`;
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

function describeFrequency(zipf) {
  if (typeof zipf !== "number" || zipf <= 0) return null;
  if (zipf >= 5.5) return "Very common";
  if (zipf >= 4.5) return "Common";
  if (zipf >= 4.0) return "Fairly common";
  if (zipf >= 3.0) return "Uncommon";
  return "Rare";
}

function formatEntryTag(entry, nt2Labels, extraLabel = null) {
  const lvl = entry.c !== null && entry.c !== undefined ? nt2Labels[entry.c] : null;
  const freqLabel = describeFrequency(entry.z);
  const parts = [];
  if (lvl) parts.push(lvl);
  if (extraLabel) parts.push(extraLabel);
  if (freqLabel) parts.push(freqLabel);
  if (!parts.length) parts.push("Dictionary entry");
  return parts.join(" · ");
}

function badgeForEntry(entry, nt2Labels, fallbackBadge = "Custom", fallbackCss = "custom") {
  if (entry && entry.c !== null && entry.c !== undefined && nt2Labels[entry.c]) {
    const lvl = nt2Labels[entry.c];
    return { badge: lvl, cssKey: lvl.toLowerCase() };
  }
  return { badge: fallbackBadge, cssKey: fallbackCss };
}

function getWordLookupInfo(rawWord, sepLemma = null) {
  const nt2Labels = modelMeta?.nt2_levels || WORD_LEVEL_LABELS;

  if (sepLemma) {
    const sepResolved = resolveWithUiFallback(dictionary, sepLemma);
    if (sepResolved) {
      const meaning =
        sepResolved.d ||
        splitCompound(dictionary, sepLemma)?.d ||
        "In Dutch curriculum (no English translation yet)";
      return {
        key: sepResolved.lemma.toLowerCase(),
        lemma: sepResolved.lemma,
        tag: formatEntryTag(sepResolved, nt2Labels, "separable verb"),
        meaning,
        ...badgeForEntry(sepResolved, nt2Labels, "Rare", "rare")
      };
    }
  }

  const resolved = resolveWithUiFallback(dictionary, rawWord);
  if (resolved && resolved.d) {
    return {
      key: resolved.lemma.toLowerCase(),
      lemma: resolved.lemma,
      tag: formatEntryTag(resolved, nt2Labels),
      meaning: resolved.d,
      ...badgeForEntry(resolved, nt2Labels, "Rare", "rare")
    };
  }

  const compound = splitCompound(dictionary, rawWord);
  if (compound && compound.d) {
    const merged = { ...compound, c: resolved?.c ?? null };
    return {
      key: compound.lemma.toLowerCase(),
      lemma: compound.lemma,
      tag: formatEntryTag(merged, nt2Labels, "Compound"),
      meaning: compound.d,
      ...badgeForEntry(merged, nt2Labels, "Compound", "rare")
    };
  }

  if (resolved) {
    return {
      key: resolved.lemma.toLowerCase(),
      lemma: resolved.lemma,
      tag: formatEntryTag(resolved, nt2Labels),
      meaning: "In Dutch curriculum (no English translation yet)",
      ...badgeForEntry(resolved, nt2Labels, "Rare", "rare")
    };
  }

  const lower = rawWord.toLowerCase();
  return {
    key: lower,
    lemma: lower,
    tag: "Not in dictionary",
    meaning: "No English translation found",
    badge: "Custom",
    cssKey: "custom"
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
    const borderlineRaw = getBorderlineNote(finalScore, thresholds, labels);
    const borderlineText = borderlineRaw
      ? borderlineRaw.replace(/^\s*·\s*/, "").replace(/^b/, "B")
      : "";
    const markerPercent = scoreToBarPercent(finalScore, thresholds);
    const { annotatedHtml, vocabItems, sentenceTexts } = renderAnnotatedText(text, sentClauseLists);
    const whyDrivers = buildWhyThisLevel(overallExtraction.features, predLabel);

    self.postMessage({
      type: "ANALYZE_RESULT",
      id,
      payload: {
        empty: false,
        predLabel,
        levelDesc: CEFR_DESCRIPTIONS[predLabel] || "",
        borderlineText,
        markerPercent,
        stats: overallExtraction.stats,
        chunkSummary,
        annotatedHtml,
        vocabItems,
        sentenceTexts,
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