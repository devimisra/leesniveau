import {assessPassage} from "./quality.js?v=1.11.1";
import {formLemmas} from "./context-data.js?v=1.11.1";
import {contextualLookups} from "./context.js?v=1.11.1";
import {
  preparePassage,
  classifyResolvedEntry,
  resolveWithUiFallback,
  splitCompound,
  applyThresholds,
  getBorderlineNote,
  scoreToBarPercent,
  escapeHtml
} from "./features.js?v=1.11.1";

const formBases = new Map(formLemmas);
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
    label: "Model tokens per sentence",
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

// Popups, vocabulary rows and exports share the same per-sense entry.
function contextualEntry(match, dictionary, meta) {
  const {lemma, meaning, tag, base} = match;
  const manual = tag === "Place name" || tag === "Surname";
  const key = manual ? "name:" + lemma.toLowerCase() : lemma + ":" + tag + ":" + meaning;
  const resolved = base && resolveWithUiFallback(dictionary, base);
  const item = resolved && classifyResolvedEntry({...resolved, d: meaning}, base, dictionary, meta);
  const display = item ?? (manual || base ? {badge: tag, cssKey: "custom"} :
    {badge: tag, cssKey: "phrase", sortRank: 5});
  const {badge, cssKey, cefrRank, sortRank} = display;
  return {key, lemma, meaning, tag: item ? badge + " · " + tag : tag, badge, cssKey, cefrRank, sortRank};
}

function renderAnnotatedText(text, sentences, dictionary, modelMeta) {
  const vocab = new Map();
  const contextLookups = [];
  const lookupIndices = new Map();
  const sentenceTexts = [];
  const html = [];
  let cursor = 0;
  for (const [index, sentence] of sentences.entries()) {
    const context = text.slice(sentence.start, sentence.end).replace(/\s+/g, " ").trim();
    sentenceTexts.push(context);
    const matches = contextualLookups(text, sentence.words);
    // A phrase can supersede a guessed verb/particle pair. Release its other
    // half too, e.g. "weer" in "loopt vertraging op door het weer".
    const superseded = new Set();
    matches.forEach((match, i) => {
      const pair = sentence.words[i].sep;
      if (match && pair) superseded.add(pair.resolved);
    });
    for (const [i, word] of sentence.words.entries()) {
      const token = text.slice(word.offset, word.offset + word.raw.length);
      let lookup = "";
      let hl = "";
      if (matches[i]) {
        const info = contextualEntry(matches[i], dictionary, modelMeta);
        if (!lookupIndices.has(info.key)) {
          lookupIndices.set(info.key, contextLookups.length);
          contextLookups.push(info);
          if (info.sortRank != null) {
            vocab.set(info.key, {...info, word: info.lemma, definition: info.meaning, sentence: context});
          }
        }
        lookup = ' data-context="' + lookupIndices.get(info.key) + '"';
        if (info.tag === "Place name" || info.tag === "Surname") {
          lookup += ' data-word="' + escapeHtml(info.lemma.toLowerCase()) + '"';
        }
        if (info.sortRank != null) hl = ' hl hl-' + info.cssKey;
      } else {
        const sep = word.sep && !superseded.has(word.sep.resolved) ? word.sep : null;
        const resolved = sep?.resolved ?? resolveWithUiFallback(dictionary, word.raw, word.sep ? undefined : word.resolved);
        const item = classifyResolvedEntry(resolved, word.raw, dictionary, modelMeta, word.comp);
        if (item && !vocab.has(item.key)) vocab.set(item.key, {...item, sentence: context});
        if (sep) lookup = ` data-sep="${escapeHtml(sep.resolved.lemma)}"`;
        if (item) hl = ` hl hl-${item.cssKey}`;
      }
      const tab = cursor === 0 ? 0 : -1;
      html.push(escapeHtml(text.slice(cursor, word.offset)),
        `<span role="button" tabindex="${tab}" class="word-token${hl}" data-sent="${index}"${lookup}>${escapeHtml(token)}</span>`);
      cursor = word.offset + word.raw.length;
    }
  }
  html.push(escapeHtml(text.slice(cursor)));
  return {annotatedHtml: html.join(""), sentenceTexts, contextLookups,
    vocabItems: [...vocab.values()].sort((a,b) => a.sortRank - b.sortRank)};
}

function buildWhyThisLevel(features, predLabel, modelMeta) {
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
  if (entry?.c != null && nt2Labels[entry.c]) {
    const badge = nt2Labels[entry.c];
    return { badge, cssKey: badge.toLowerCase(), cefrRank: entry.c };
  }
  if (fallbackBadge === "Compound") return {badge: "Compound", cssKey: "rare", cefrRank: 2};
  if (entry?.d && entry.z > 0 && entry.z < modelMeta.rare_zipf_threshold) {
    return {badge: `Rare · ${entry.z}`, cssKey: "rare", cefrRank: 3};
  }
  return {badge: fallbackBadge, cssKey: fallbackCss};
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
        ...badgeForEntry(sepResolved, nt2Labels)
      };
    }
  }

  const resolved = resolveWithUiFallback(dictionary, rawWord);
  if (resolved && resolved.d) {
    const base = formBases.get(rawWord.toLowerCase());
    return {
      key: resolved.lemma.toLowerCase(),
      lemma: resolved.lemma,
      tag: formatEntryTag(resolved, nt2Labels, base ? "form of " + base : null),
      meaning: resolved.d,
      ...badgeForEntry(resolved, nt2Labels)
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
      ...badgeForEntry(resolved, nt2Labels)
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

let ort;
let session;

async function initialize() {
  ort = await import("./vendor/ort.wasm.min.mjs");
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmPaths = new URL("./vendor/", self.location.href).href;
  async function json(path) {
    const response = await fetch(path);
    if (!response.ok) throw new Error(`HTTP ${response.status} loading ${path}`);
    return response.json();
  }
  const version = new URL(self.location.href).search;
  [dictionary, modelMeta, session] = await Promise.all([
    json("./dictionary.json" + version), json("./model_meta.json" + version),
    ort.InferenceSession.create("./leesniveau_model.onnx" + version, {executionProviders: ["wasm"]})
  ]);
  return modelMeta.version;
}

async function score(rows) {
  const cols = rows[0].length;
  const flat = new Float32Array(rows.length * cols);
  rows.forEach((row, i) => flat.set(row, i * cols));
  const tensor = new ort.Tensor("float32", flat, [rows.length, cols]);
  const outputs = await session.run({[session.inputNames[0]]: tensor});
  return outputs[session.outputNames[0]].data;
}

export async function analyze(input, dict, meta, predict = score) {
  const text = input.normalize("NFC");
  const {sentences, overall, sections} = preparePassage(text, dict, meta);
  if (!overall) return {empty: true, message: /\p{L}/u.test(text)
    ? "No Dutch words found. Try a passage written mainly in Dutch."
    : "Enter a Dutch sentence to grade."};
  const quality = assessPassage(text, sentences, dict);
  const result = {
    empty: false, quality, stats: overall.stats,
    ...renderAnnotatedText(text, sentences, dict, meta)
  };
  if (quality.reason) {
    return {...result, predLabel: null, levelDesc: "No reading estimate", borderlineText: "",
      markerPercent: null, chunkSummary: null, whyDrivers: []};
  }
  const {thresholds, labels} = meta;
  const split = sections.length > 1;
  const scores = await predict(split ? sections.map(c => c.features) : [overall.features]);
  if (scores.length !== (split ? sections.length : 1) || !scores.every(Number.isFinite)) {
    throw new Error("Missing or invalid model score");
  }
  const finalScore = split
    ? sections.reduce((sum,c,i) => sum + c.words * scores[i], 0) /
      sections.reduce((sum,c) => sum + c.words, 0)
    : scores[0];
  const predLabel = labels[applyThresholds(finalScore, thresholds)];
  if (split) {
    quality.warnings.push("Long passage. Compare the section levels below.");
  }
  return {
    ...result, predLabel, levelDesc: CEFR_DESCRIPTIONS[predLabel],
    borderlineText: getBorderlineNote(finalScore, thresholds, labels)
      .replace(/^\s*·\s*/, "").replace(/^b/, "B"),
    markerPercent: scoreToBarPercent(finalScore, thresholds),
    chunkSummary: split ? {
      chunkCount: sections.length,
      levelDistribution: Array.from(scores, value => labels[applyThresholds(value, thresholds)])
    } : null,
    whyDrivers: buildWhyThisLevel(overall.features, predLabel, meta)
  };
}

if (typeof self !== "undefined") self.onmessage = async ({data: {type, id, payload}}) => {
  try {
    let result;
    if (type === "INIT") result = await initialize();
    else if (type === "ANALYZE") result = await analyze(payload.text, dictionary, modelMeta);
    else if (type === "LOOKUP_WORD") result = getWordLookupInfo(payload.word, payload.sepLemma);
    else throw new Error("Unknown worker request");
    self.postMessage({id, payload: result});
  } catch (error) {
    self.postMessage({id, error: error.message});
  }
};
