import * as ort from "https://cdn.jsdelivr.net/npm/onnxruntime-web@1/dist/ort.min.mjs";
import {
  WORD_RE,
  CLAUSE_SPLIT_RE,
  LONG_TEXT_WORD_LIMIT,
  applyThresholds,
  getBorderlineNote,
  scoreToBarPercent,
  splitSentences,
  extractFeaturesFromSentences,
  buildChunks,
  findSeparableMatches,
  resolveEntry,
  resolveInflectedUi,
  splitCompound,
  classifyResolvedEntry,
  classifyVocabToken
} from "./features.js?v=1.6.0";

let session = null;
let dictionary = null;
let modelMeta = null;

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function initWorker() {
  const metaResp = await fetch("./model_meta.json", { cache: "no-store" });
  if (!metaResp.ok) throw new Error(`model_meta.json HTTP ${metaResp.status}`);
  modelMeta = await metaResp.json();

  const v = encodeURIComponent(modelMeta.version || "1.6.0");
  const [modelResp, dictResp] = await Promise.all([
    fetch(`./leesniveau_model.onnx?v=${v}`),
    fetch(`./dictionary.json?v=${v}`)
  ]);

  if (!modelResp.ok) throw new Error(`leesniveau_model.onnx HTTP ${modelResp.status}`);
  if (!dictResp.ok) throw new Error(`dictionary.json HTTP ${dictResp.status}`);

  const [modelBuffer, dictJson] = await Promise.all([
    modelResp.arrayBuffer(),
    dictResp.json()
  ]);

  session = await ort.InferenceSession.create(modelBuffer);
  dictionary = dictJson;

  return modelMeta;
}

async function predictCEFR(features) {
  const inputName = session.inputNames[0];
  const outputName = session.outputNames[0];
  const tensor = new ort.Tensor("float32", Float32Array.from(features), [1, features.length]);
  const outputs = await session.run({ [inputName]: tensor });
  const rawScore = Number(outputs[outputName].data[0]);
  const labelIndex = applyThresholds(rawScore, modelMeta.thresholds);
  const label = modelMeta.labels[labelIndex] || "Unknown";
  return { rawScore, label };
}

function buildAnnotatedAndVocab(text) {
  const sentSegmenter = new Intl.Segmenter("nl", { granularity: "sentence" });
  const wordSegmenter = new Intl.Segmenter("nl", { granularity: "word" });
  const vocabMap = new Map();
  let html = "";

  for (const { segment: sentence } of sentSegmenter.segment(text)) {
    const cleanContext = sentence.replace(/\s+/g, " ").trim();

    const sepOverrideQueue = [];
    for (const clauseStr of sentence.split(CLAUSE_SPLIT_RE)) {
      const clauseWords = clauseStr.match(WORD_RE) || [];
      const sepMatches = findSeparableMatches(clauseWords, dictionary);
      for (let i = 0; i < clauseWords.length; i++) {
        sepOverrideQueue.push({
          surface: clauseWords[i],
          sep: sepMatches.get(i) || null
        });
      }
    }
    let qIdx = 0;

    for (const { segment, isWordLike } of wordSegmenter.segment(sentence)) {
      if (!isWordLike) {
        html += escapeHtml(segment);
        continue;
      }

      let sepOverride = null;
      while (qIdx < sepOverrideQueue.length) {
        const entry = sepOverrideQueue[qIdx++];
        if (entry.surface === segment) {
          sepOverride = entry.sep;
          break;
        }
      }

      const item = sepOverride
        ? classifyResolvedEntry(sepOverride.resolved, sepOverride.resolved.lemma, dictionary, modelMeta)
        : classifyVocabToken(segment, dictionary, modelMeta);

      const sepAttr = sepOverride?.resolved?.lemma
        ? ` data-sep-lemma="${escapeHtml(sepOverride.resolved.lemma)}"`
        : "";

      if (item) {
        const tooltip = escapeHtml(`[${item.badge}] ${item.word}: ${item.definition}`);
        html += `<span class="word-token hl hl-${item.cssKey}" data-word="${escapeHtml(segment)}"${sepAttr} title="${tooltip}">${escapeHtml(segment)}</span>`;
        if (!vocabMap.has(item.key)) {
          vocabMap.set(item.key, { ...item, context: cleanContext });
        }
      } else {
        html += `<span class="word-token" data-word="${escapeHtml(segment)}"${sepAttr}>${escapeHtml(segment)}</span>`;
      }
    }
  }

  const vocabItems = [...vocabMap.values()].sort(
    (a, b) => b.sortRank - a.sortRank || a.word.localeCompare(b.word, "nl")
  );

  return { annotatedHtml: html, vocabItems };
}

function getWordLookupInfo(segment, sepLemma) {
  const nt2Labels = modelMeta?.nt2_levels || ["A1", "A2", "B1", "B2", "C1"];

  if (sepLemma && dictionary && Object.prototype.hasOwnProperty.call(dictionary, sepLemma)) {
    const sepEntry = dictionary[sepLemma];
    const isTuple = Array.isArray(sepEntry) && sepEntry[0] !== "=";
    const dVal = isTuple ? sepEntry[0] : sepEntry?.d;
    const cVal = isTuple ? sepEntry[2] : sepEntry?.c;
    const lvl = cVal !== undefined && cVal !== null ? nt2Labels[cVal] : null;
    return {
      lemma: sepLemma,
      tag: lvl ? `${lvl} · verb` : "verb",
      meaning: dVal || "No English gloss available"
    };
  }

  const resolved = resolveEntry(dictionary, segment) || resolveInflectedUi(dictionary, segment);
  if (resolved && resolved.d) {
    const lvl = resolved.c !== null ? nt2Labels[resolved.c] : null;
    const tag = lvl || (resolved.z > 0 ? `Zipf ${Number(resolved.z).toFixed(1)}` : null);
    return { lemma: resolved.lemma, tag, meaning: resolved.d };
  }

  const compound = splitCompound(dictionary, segment);
  if (compound && compound.d) {
    return { lemma: compound.lemma, tag: "Compound", meaning: compound.d };
  }

  if (resolved && resolved.c !== null) {
    return {
      lemma: resolved.lemma,
      tag: nt2Labels[resolved.c] || null,
      meaning: "NT2Lex entry (no English gloss available)"
    };
  }

  return { lemma: segment, tag: null, meaning: "Not in dictionary" };
}

async function gradeText(text) {
  const sentWordLists = splitSentences(text);
  const fullDoc = extractFeaturesFromSentences(sentWordLists, dictionary, modelMeta);
  if (!fullDoc) {
    return { emptyWords: true };
  }

  let rawScore;
  let label;
  let chunkCount = 1;
  let parityDebug = null;

  if (fullDoc.stats.numWords > LONG_TEXT_WORD_LIMIT) {
    const chunks = buildChunks(sentWordLists);
    chunkCount = chunks.length;
    let weightedSum = 0;
    let totalWeight = 0;

    for (const ch of chunks) {
      const chExtracted = extractFeaturesFromSentences(ch.sents, dictionary, modelMeta);
      const res = await predictCEFR(chExtracted.features);
      weightedSum += res.rawScore * ch.words;
      totalWeight += ch.words;
    }

    rawScore = weightedSum / totalWeight;
    const labelIdx = applyThresholds(rawScore, modelMeta.thresholds);
    label = modelMeta.labels[labelIdx] || "Unknown";
  } else {
    const res = await predictCEFR(fullDoc.features);
    rawScore = res.rawScore;
    label = res.label;
    parityDebug = {
      features: Object.fromEntries(
        modelMeta.features.map((name, i) => [name, Number(fullDoc.features[i].toFixed(4))])
      ),
      rawScore: Number(rawScore.toFixed(4)),
      label
    };
  }

  const borderlineNote = getBorderlineNote(rawScore, modelMeta.thresholds, modelMeta.labels);
  const markerPercent = scoreToBarPercent(rawScore, modelMeta.thresholds);
  const { annotatedHtml, vocabItems } = buildAnnotatedAndVocab(text);

  return {
    emptyWords: false,
    label,
    rawScore,
    chunkCount,
    borderlineNote,
    markerPercent,
    stats: fullDoc.stats,
    annotatedHtml,
    vocabItems,
    parityDebug
  };
}

self.addEventListener("message", async event => {
  const { id, type, payload } = event.data || {};
  try {
    if (type === "init") {
      const meta = await initWorker();
      self.postMessage({ id, ok: true, data: { modelMeta: meta } });
    } else if (type === "grade") {
      const data = await gradeText(payload.text);
      self.postMessage({ id, ok: true, data });
    } else if (type === "lookup") {
      const info = getWordLookupInfo(payload.segment, payload.sepLemma);
      self.postMessage({ id, ok: true, data: info });
    }
  } catch (err) {
    self.postMessage({ id, ok: false, error: err?.message || String(err) });
  }
});
