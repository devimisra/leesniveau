import {
  splitSentences,
  extractFeaturesFromSentences,
  buildChunks,
  classifyResolvedEntry,
  findSeparableMatches,
  resolveEntry,
  resolveInflectedUi,
  applyThresholds,
  getBorderlineNote,
  scoreToBarPercent,
  LONG_TEXT_WORD_LIMIT
} from "./features.js?v=1.6.1";

let dictionary = null;
let modelMeta = null;

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderAnnotatedText(rawText) {
  const sentClauseLists = splitSentences(rawText);
  const sentMatches = sentClauseLists.map(clauses =>
    clauses.map(clauseWords => findSeparableMatches(clauseWords, dictionary))
  );

  const vocabMap = new Map();
  let matchCursor = 0;

  const html = rawText.replace(/[A-Za-zÀ-ÖØ-öø-ÿ]+(?:['-][A-Za-zÀ-ÖØ-öø-ÿ]+)*/g, token => {
    const m = sentMatches[matchCursor.sent]?.[matchCursor.clause]?.get(matchCursor.word);
    matchCursor = advanceCursor(sentMatches, matchCursor);

    let vocabInfo = null;
    if (m) {
      vocabInfo = classifyResolvedEntry(m.resolved, token, dictionary, modelMeta);
    } else {
      vocabInfo = classifyResolvedEntry(resolveEntry(dictionary, token), token, dictionary, modelMeta);
    }

    if (vocabInfo) {
      if (!vocabMap.has(vocabInfo.key)) {
        vocabMap.set(vocabInfo.key, vocabInfo);
      }
      return `<span class="word-token hl hl-${vocabInfo.cssKey}" data-word="${escapeHtml(token)}">${escapeHtml(token)}</span>`;
    }
    return `<span class="word-token" data-word="${escapeHtml(token)}">${escapeHtml(token)}</span>`;
  });

  const vocabItems = Array.from(vocabMap.values()).sort((a, b) => a.sortRank - b.sortRank);
  return { annotatedHtml: html, vocabItems };
}

function advanceCursor(sentMatches, cursor) {
  if (!cursor) {
    for (let s = 0; s < sentMatches.length; s++) {
      for (let c = 0; c < sentMatches[s].length; c++) {
        return { sent: s, clause: c, word: 0 };
      }
    }
    return { sent: 0, clause: 0, word: 0 };
  }
  let { sent, clause, word } = cursor;
  word++;
  const curClauseLen = sentMatches[sent]?.[clause]?.size ?? 0;
  if (word >= curClauseLen) {
    word = 0;
    clause++;
    if (clause >= (sentMatches[sent]?.length ?? 0)) {
      clause = 0;
      sent++;
    }
  }
  return { sent, clause, word };
}

function getWordLookupInfo(rawWord, sepLemma = null) {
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

  const resolved = resolveEntry(dictionary, rawWord) || resolveInflectedUi(dictionary, rawWord);
  if (!resolved) {
    return {
      lemma: rawWord.toLowerCase(),
      tag: "Unlisted / OOV",
      meaning: "Not found in Wiktionary or NT2Lex"
    };
  }

  const lvl = resolved.c !== null && resolved.c !== undefined ? nt2Labels[resolved.c] : null;
  const tagParts = [];
  if (lvl) tagParts.push(lvl);
  if (resolved.z > 0) tagParts.push(`Zipf ${resolved.z}`);
  if (!tagParts.length) tagParts.push("Lexical entry");

  return {
    lemma: resolved.lemma,
    tag: tagParts.join(" · "),
    meaning: resolved.d || "No English gloss available"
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
        vocabItems
      }
    });
    return;
  }

  if (type === "LOOKUP_WORD") {
    const info = getWordLookupInfo(payload.word, payload.sepLemma || null);
    self.postMessage({ type: "LOOKUP_RESULT", id, payload: info });
  }
};