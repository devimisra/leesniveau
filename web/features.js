const ABBREV_RE =
  /(?<![\p{L}\p{N}_])(?:o\.a|bijv|d\.w\.z|i\.p\.v|m\.b\.v|m\.a\.w|t\.o\.v|t\.a\.v|i\.v\.m|n\.a\.v|o\.b\.v|o\.i\.d|e\.d|enz|etc|nl|dr|drs|prof|mr|ir|dhr|mw|mevr|fam|blz|pag|nr|ca|st|max|min|tel|a\.u\.b|s\.v\.p)\./giu;
const SENT_SPLIT_RE = /[.!?]+(?:\s+|$)|\r?\n+/g;
const CLAUSE_SPLIT_RE = /^(?:en|maar|want|of|dus|omdat|dat|toen|terwijl|hoewel|indien|zodat|waardoor|waarbij|als|wanneer|omtrent)$/i;
const WORD_RE = /[A-Za-zÀ-ÖØ-öø-ÿ]+(?:['-][A-Za-zÀ-ÖØ-öø-ÿ]+)*/g;
export const LONG_TEXT_WORD_LIMIT = 350;
const CHUNK_TARGET_WORDS = 200;

const SEPARABLE_PARTICLES = new Set([
  "aan", "achter", "af", "bij", "binnen", "boven", "buiten", "door", "gelijk", "goed",
  "in", "langs", "mee", "mis", "na", "neer", "om", "onder", "op", "open", "over",
  "rond", "samen", "schoon", "stil", "tegen", "terug", "thuis", "toe", "tussen",
  "uit", "vast", "voor", "voort", "vrij", "weg", "weer"
]);

const AUX_OR_STOP_VERBS = new Set([
  "zijn", "hebben", "worden", "kunnen", "moeten", "zullen", "willen", "mogen",
  "de", "het", "een", "dat", "die", "wat", "wie", "waar", "hoe"
]);

export function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function isVerbInfinitive(lemma) {
  return /(?:en|aan|oen|ijn|ien)$/.test(lemma) && lemma.length >= 5;
}

function isCapitalized(word) {
  if (!word) return false;
  const ch = word[0];
  return ch !== ch.toLowerCase() && ch === ch.toUpperCase();
}

// Safe dictionary lookup (guards against JS Object.prototype keys like "constructor")
function lookupExact(dictionary, lower) {
  if (!dictionary || !Object.prototype.hasOwnProperty.call(dictionary, lower)) return null;
  const entry = dictionary[lower];
  if (!Array.isArray(entry)) return null;

  if (entry[0] === "=") {
    const baseWord = entry[1];
    const ptrC = entry[2] !== undefined ? entry[2] : null;
    const base =
      baseWord && Object.prototype.hasOwnProperty.call(dictionary, baseWord)
        ? dictionary[baseWord]
        : null;
    if (!Array.isArray(base)) {
      return { lemma: lower, d: null, z: 0, c: ptrC };
    }
    const c = ptrC ?? base[2] ?? null;
    return {
      lemma: baseWord,
      d: base[0] !== undefined ? base[0] : null,
      z: base[1] !== undefined ? base[1] : 0,
      c
    };
  }

  return {
    lemma: lower,
    d: entry[0] !== undefined ? entry[0] : null,
    z: entry[1] !== undefined ? entry[1] : 0,
    c: entry[2] !== undefined ? entry[2] : null
  };
}

// Resolve inflections, 's plurals (auto's -> auto), and hyphenated forms (e-mail -> email)
export function resolveEntry(dictionary, rawWord) {
  const lower = rawWord.toLowerCase().replace(/’/g, "'");
  let hit = lookupExact(dictionary, lower);
  if (hit) return hit;

  if (lower.endsWith("'s") && lower.length > 3) {
    hit = lookupExact(dictionary, lower.slice(0, -2));
    if (hit) return hit;
  }
  if (lower.includes("-")) {
    hit = lookupExact(dictionary, lower.replace(/-/g, ""));
    if (hit) return hit;
  }
  return null;
}

// Match clause-final separable particle with earlier finite verb in the same clause
// Returns Map<tokenIndex, { resolved, surfaceLength, role: "verb" | "particle" }>
export function findSeparableMatches(clauseWords, dictionary) {
  const matches = new Map();
  if (clauseWords.length < 2) return matches;

  const lastIdx = clauseWords.length - 1;
  const particleLower = clauseWords[lastIdx].toLowerCase();
  if (!SEPARABLE_PARTICLES.has(particleLower)) return matches;

  for (let i = 0; i < lastIdx; i++) {
    const rawVerb = clauseWords[i];
    const verbLower = rawVerb.toLowerCase();
    if (SEPARABLE_PARTICLES.has(verbLower)) continue;

    const verbResolved = resolveEntry(dictionary, rawVerb);
    const stemLemmas = [];
    if (verbResolved && isVerbInfinitive(verbResolved.lemma)) {
      stemLemmas.push(verbResolved.lemma);
    }
    // Lightweight fallback for finite verb stems not explicitly linked in Wiktionary
    for (const suf of ["ten", "den", "te", "de", "t"]) {
      if (verbLower.endsWith(suf) && verbLower.length - suf.length >= 3) {
        const root = verbLower.slice(0, -suf.length);
        stemLemmas.push(root + "en");
        if (root.length >= 2 && root.at(-1) === root.at(-2)) {
          stemLemmas.push(root.slice(0, -1) + "en");
        }
      }
    }

    for (const stem of stemLemmas) {
      if (AUX_OR_STOP_VERBS.has(stem)) continue;
      const candidate = particleLower + stem;
      const compHit = lookupExact(dictionary, candidate);
      if (compHit && (compHit.d || compHit.c !== null)) {
        const mergedLen = rawVerb.length + clauseWords[lastIdx].length;
        matches.set(i, { resolved: compHit, surfaceLength: mergedLen, role: "verb" });
        matches.set(lastIdx, { resolved: compHit, surfaceLength: mergedLen, role: "particle" });
        return matches;
      }
    }
  }

  return matches;
}

function expandStemCandidates(base, vowels) {
  const out = [base];

  // Geminate consonant reduction (snell -> snel, mannet -> man)
  if (base.length >= 4 && base.at(-1) === base.at(-2) && !vowels.includes(base.at(-1))) {
    out.push(base.slice(0, -1));
  }

  // Open-syllable long vowel restoration (langjarig, groot -> grote)
  if (
    base.length >= 3 &&
    !vowels.includes(base.at(-1)) &&
    "aeou".includes(base.at(-2)) &&
    !vowels.includes(base.at(-3))
  ) {
    out.push(base.slice(0, -1) + base.at(-2) + base.at(-1));
  }

  // -el -> -eel (actuele -> actueel, culturele -> cultureel)
  if (base.endsWith("el") && base.length >= 4) {
    out.push(base.slice(0, -2) + "eel");
  }

  // Final devoicing v -> f, z -> s (actieve -> actief, boze -> boos)
  if (base.endsWith("v")) {
    out.push(base.slice(0, -1) + "f");
  } else if (base.endsWith("z")) {
    out.push(base.slice(0, -1) + "s");
    if (base.length >= 3 && "aeou".includes(base.at(-2)) && !vowels.includes(base.at(-3))) {
      out.push(base.slice(0, -2) + base.at(-2) + "s");
    }
  }

  // Diaeresis cleanup (financiële -> financieel, materiële -> materieel)
  if (base.includes("ë")) {
    const clean = base.replace(/ë/g, "e");
    out.push(clean);
    if (clean.endsWith("iel")) out.push(clean.slice(0, -3) + "ieel");
    else if (clean.endsWith("el")) out.push(clean.slice(0, -2) + "eel");
  }

  return out;
}

// Resolve inflected adjectives, comparatives/superlatives, plurals, diminutives, and participles
export function resolveInflectedUi(dictionary, rawWord) {
  const lower = rawWord.toLowerCase().replace(/’/g, "'");
  if (lower.length < 4) return null;

  const vowels = "aeiouy";
  const candidates = [];

  // 1. -heden -> -heid (mogelijkheden -> mogelijkheid)
  if (lower.endsWith("heden") && lower.length >= 7) {
    candidates.push(lower.slice(0, -5) + "heid");
  }

  // 2. Diminutives (-etjes, -pjes, -tjes, -jes, -etje, -pje, -tje, -je)
  for (const dim of ["etjes", "pjes", "tjes", "jes", "etje", "pje", "tje", "je"]) {
    if (lower.endsWith(dim) && lower.length - dim.length >= 3) {
      const stem = lower.slice(0, -dim.length);
      candidates.push(...expandStemCandidates(stem, vowels));
    }
  }

  // 3. Regular & separable past participles (gemaakte -> maken, aangekondigde -> aankondigen)
  const addParticipleInfinitives = stem => {
    for (const s of expandStemCandidates(stem, vowels)) {
      candidates.push(s + "en");
    }
  };
  for (const suf of ["de", "te", "d", "t"]) {
    if (!lower.endsWith(suf) || lower.length - suf.length < 5) continue;
    const body = lower.slice(0, -suf.length);
    if (body.startsWith("ge") && body.length >= 5) {
      addParticipleInfinitives(body.slice(2));
    } else {
      for (const part of SEPARABLE_PARTICLES) {
        if (body.startsWith(part + "ge") && body.length - part.length - 2 >= 3) {
          const inner = body.slice(part.length + 2);
          for (const s of expandStemCandidates(inner, vowels)) {
            candidates.push(part + s + "en");
          }
        }
      }
    }
  }

  // 4. Adjective/comparative/superlative/plural inflections (-ere, -ste, -er, -st, -en, -e, -s)
  for (const suf of ["ere", "ste", "er", "st", "en", "e", "s"]) {
    if (!lower.endsWith(suf) || lower.length - suf.length < 3) continue;
    const base = lower.slice(0, -suf.length);
    candidates.push(...expandStemCandidates(base, vowels));
    if (suf === "en" && base.endsWith("ë")) {
      candidates.push(base.slice(0, -1) + "e");
    }
  }

  const seen = new Set([lower]);
  for (const cand of candidates) {
    if (seen.has(cand)) continue;
    seen.add(cand);
    const hit = resolveEntry(dictionary, cand);
    if (hit && hit.d) return hit;
  }
  return null;
}

export function resolveWithUiFallback(dictionary, rawWord, direct = resolveEntry(dictionary, rawWord)) {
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

function resolveCompoundRight(dictionary, rawPart) {
  const direct = resolveEntry(dictionary, rawPart);
  if (direct && direct.d) return direct;

  const inflected = resolveInflectedUi(dictionary, rawPart);
  if (inflected && inflected.d) return inflected;

  return null;
}

// Split unlisted Dutch compounds & derivational prefixes (e.g., weekjournaal, woningcorporaties)
export function splitCompound(dictionary, rawWord) {
  if (rawWord.length < 6 || /^[A-Z0-9]+$/.test(rawWord)) return null;

  const lower = rawWord.toLowerCase();
  const prefixes = [
    ["her", "re-"],
    ["wan", "mis- / bad"],
    ["mis", "mis- / wrong"]
  ];
  for (const [pref, gloss] of prefixes) {
    if (lower.startsWith(pref) && lower.length - pref.length >= 4) {
      const stem = resolveCompoundRight(dictionary, lower.slice(pref.length));
      if (stem && stem.d && stem.z >= 2.5) {
        return {
          lemma: lower,
          d: `${pref}- (${gloss}) + ${stem.lemma} (${stem.d})`,
          z: stem.z,
          c: null,
          isCompound: true
        };
      }
    }
  }

  const linkers = ["", "s", "e", "en"];
  let best = null;

  for (let i = 3; i <= lower.length - 3; i++) {
    const leftRes = resolveEntry(dictionary, lower.slice(0, i));
    if (!leftRes || !leftRes.d || leftRes.z < 2.5) continue;

    for (const linker of linkers) {
      if (linker && !lower.startsWith(linker, i)) continue;
      const rightRaw = lower.slice(i + linker.length);
      if (rightRaw.length < 3) continue;

      const rightRes = resolveCompoundRight(dictionary, rightRaw);
      if (!rightRes || !rightRes.d || rightRes.z < 2.5) continue;

      const score = leftRes.z + rightRes.z + (linker === "" ? 0.2 : 0);
      if (!best || score > best.score) {
        best = {
          lemma: lower,
          d: `${leftRes.lemma} (${leftRes.d}) + ${rightRes.lemma} (${rightRes.d})`,
          z: Math.min(leftRes.z, rightRes.z),
          c: null,
          isCompound: true,
          score
        };
      }
    }
  }

  return best;
}

// Matches NumPy's default linear-interpolated percentile
function percentile(values, p) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = (p / 100) * (sorted.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

// Matches np.digitize(score, thresholds)
export function applyThresholds(score, thresholds) {
  let idx = 0;
  while (idx < thresholds.length && score >= thresholds[idx]) {
    idx++;
  }
  return idx;
}

// Flag scores within ±0.15 of a calibrated CEFR boundary
export function getBorderlineNote(rawScore, thresholds, labels) {
  if (!Array.isArray(thresholds) || !Array.isArray(labels)) return "";
  for (let i = 0; i < thresholds.length; i++) {
    if (Math.abs(rawScore - thresholds[i]) <= 0.15) {
      const lo = labels[i];
      const hi = labels[i + 1];
      if (lo && hi) return ` · borderline ${lo} / ${hi}`;
    }
  }
  return "";
}

// Position score marker inside its threshold-calibrated segment on the 6-band bar
export function scoreToBarPercent(score, thresholds) {
  const bounds = [0, ...thresholds, 5];
  const clamped = Math.max(0, Math.min(5, score));
  const idx = applyThresholds(clamped, thresholds);
  const lo = bounds[idx];
  const hi = bounds[idx + 1];
  const frac = hi > lo ? Math.max(0, Math.min(1, (clamped - lo) / (hi - lo))) : 0.5;
  return ((idx + frac) / 6) * 100;
}

// Preserve offsets into the normalized passage, including conjunctions that
// the trained model treats as clause separators rather than lexical features.
export function splitSentences(text) {
  const clean = text.normalize("NFC").replace(/’/g, "'")
    .replace(ABBREV_RE, m => m.replace(/\./g, "·"));
  const sentences = [];
  let start = 0;
  function append(end) {
    const source = clean.slice(start, end);
    const words = [];
    const clauses = [];
    let clause = [];
    let last = 0;
    for (const match of source.matchAll(WORD_RE)) {
      const raw = match[0];
      const boundary = CLAUSE_SPLIT_RE.test(raw);
      if (boundary || /[,;:()\u2013\u2014]/.test(source.slice(last, match.index))) {
        if (clause.length) clauses.push(clause);
        clause = [];
      }
      const token = {raw, offset: start + match.index, sep: null};
      words.push(token);
      if (!boundary) clause.push(token);
      last = match.index + raw.length;
    }
    if (clause.length) clauses.push(clause);
    if (words.length) sentences.push({start, end, words, clauses});
    start = end;
  }
  for (const match of clean.matchAll(SENT_SPLIT_RE)) append(match.index + match[0].length);
  if (start < clean.length) append(clean.length);
  return sentences;
}

function prepareSentence(sentence, dictionary) {
  if (sentence.tokens && sentence.dictionary === dictionary) return;
  const tokens = [];
  for (const clause of sentence.clauses) {
    const matches = findSeparableMatches(clause.map(w => w.raw), dictionary);
    for (const [i, word] of clause.entries()) {
      const sep = matches.get(i);
      word.sep = sep;
      if (sep?.role === "particle") continue;
      const resolved = sep?.resolved ?? resolveEntry(dictionary, word.raw);
      const comp = !sep && (!resolved || (!resolved.d && resolved.z <= 0))
        ? splitCompound(dictionary, word.raw) : null;
      word.resolved = resolved;
      word.comp = comp;
      tokens.push({wordLen: sep?.surfaceLength ?? word.raw.length, rawWord: word.raw,
        resolved, comp, tokIdx: tokens.length, offset: word.offset});
    }
  }
  sentence.tokens = tokens;
  sentence.dictionary = dictionary;
}

export function extractFeaturesFromSentences(sentences, dictionary, modelMeta) {
  const rareThreshold = modelMeta.rare_zipf_threshold ?? 4.0;
  const sentLengths = [];
  const mergedTokens = [];
  let surfaceWords = 0;
  for (const sentence of sentences) {
    prepareSentence(sentence, dictionary);
    surfaceWords += sentence.words.length;
    if (sentence.tokens.length) sentLengths.push(sentence.tokens.length);
    for (const token of sentence.tokens) mergedTokens.push(token);
  }

  const numWords = mergedTokens.length;
  const numSents = sentLengths.length;
  if (numWords === 0 || numSents === 0) return null;

  const avgSentLen = numWords / numSents;
  const maxSentLen = sentLengths.reduce((max, len) => Math.max(max, len), 0);
  const variance = sentLengths.reduce((sum, len) => sum + (len - avgSentLen) ** 2, 0) / numSents;
  const stdSentLen = Math.sqrt(variance);

  const avgWordLen = mergedTokens.reduce((sum, t) => sum + t.wordLen, 0) / numWords;
  const longWordRatio = mergedTokens.filter(t => t.wordLen >= 10).length / numWords;

  const uniqueLemmas = new Set();
  const validZipf = [];
  const nt2FirstScores = [];
  let nt2A1A2 = 0;
  let nt2B2Plus = 0;
  let rareNt2Oov = 0;
  let commonNt2Oov = 0;

  for (const tok of mergedTokens) {
    const { rawWord, resolved, comp, tokIdx } = tok;
    if (resolved) {
      uniqueLemmas.add(resolved.lemma);
      const effZ = resolved.z > 0 ? resolved.z : (comp ? comp.z : 0);
      if (effZ > 0) validZipf.push(effZ);
      if (resolved.c !== null) {
        nt2FirstScores.push(resolved.c);
        if (resolved.c <= 1) nt2A1A2++;
        else if (resolved.c >= 3) nt2B2Plus++;
      } else if (effZ > 0 && effZ >= rareThreshold) {
        commonNt2Oov++;
      } else {
        rareNt2Oov++;
      }
    } else if (comp) {
      uniqueLemmas.add(comp.lemma);
      validZipf.push(comp.z);
      if (comp.z >= rareThreshold) {
        commonNt2Oov++;
      } else {
        rareNt2Oov++;
      }
    } else {
      uniqueLemmas.add(rawWord.toLowerCase());
      if (!(tokIdx > 0 && isCapitalized(rawWord))) {
        rareNt2Oov++;
      }
    }
  }

  let maasA2 = 0;
  if (numWords > 1 && uniqueLemmas.size < numWords) {
    const logN = Math.log(numWords);
    maasA2 = (logN - Math.log(uniqueLemmas.size)) / (logN * logN);
  }

  let p10Zipf = 0;
  let rareWordRatio = 0;
  if (validZipf.length > 0) {
    p10Zipf = percentile(validZipf, 10);
    rareWordRatio = validZipf.filter(z => z < rareThreshold).length / validZipf.length;
  }

  const nt2MeanFirst =
    nt2FirstScores.length > 0
      ? nt2FirstScores.reduce((a, b) => a + b, 0) / nt2FirstScores.length
      : 4.0;

  return {
    features: [
      avgSentLen,
      maxSentLen,
      stdSentLen,
      avgWordLen,
      longWordRatio,
      maasA2,
      p10Zipf,
      rareWordRatio,
      nt2MeanFirst,
      rareNt2Oov / numWords,
      commonNt2Oov / numWords
    ],
    stats: {
      numWords: surfaceWords,
      avgSentLen: surfaceWords / sentences.length,
      a1a2Pct: (nt2A1A2 / numWords) * 100,
      b2PlusPct: (nt2B2Plus / numWords) * 100
    }
  };
}

// Preserve normal sentence boundaries. Split very long unpunctuated passages
// into sections too, keeping the already resolved tokens and word offsets.
export function buildChunks(sentences) {
  const chunks = [];
  let cur = [];
  let curWords = 0;
  function push(sentence) {
    if (curWords >= 60 && curWords + sentence.words.length > CHUNK_TARGET_WORDS + 60) {
      chunks.push({sents: cur, words: curWords});
      cur = [];
      curWords = 0;
    }
    cur.push(sentence);
    curWords += sentence.words.length;
    if (curWords >= CHUNK_TARGET_WORDS) {
      chunks.push({sents: cur, words: curWords});
      cur = [];
      curWords = 0;
    }
  }
  for (const sentence of sentences) {
    if (sentence.words.length <= CHUNK_TARGET_WORDS) {
      push(sentence);
      continue;
    }
    let cursor = 0;
    for (let i = 0; i < sentence.words.length; i += CHUNK_TARGET_WORDS) {
      const end = i + CHUNK_TARGET_WORDS;
      const words = sentence.words.slice(i, end);
      const stop = sentence.words[end]?.offset ?? sentence.end;
      const first = cursor;
      while (cursor < sentence.tokens.length && sentence.tokens[cursor].offset < stop) cursor++;
      push({words, tokens: sentence.tokens.slice(first, cursor), dictionary: sentence.dictionary});
    }
  }
  if (curWords < 60 && chunks.length) {
    chunks.at(-1).sents.push(...cur);
    chunks.at(-1).words += curWords;
  } else if (curWords) {
    chunks.push({sents: cur, words: curWords});
  }
  return chunks;
}

// The evaluation script uses the same section boundaries as browser inference.
export function preparePassage(text, dictionary, meta) {
  const sentences = splitSentences(text);
  const overall = extractFeaturesFromSentences(sentences, dictionary, meta);
  const sections = overall && overall.stats.numWords > LONG_TEXT_WORD_LIMIT
    ? buildChunks(sentences).map(chunk => ({
        words: chunk.words,
        features: extractFeaturesFromSentences(chunk.sents, dictionary, meta)?.features
      })).filter(section => section.features)
    : [];
  return {sentences, overall, sections};
}

// Classify a resolved entry or surface token for UI vocabulary highlighting (A1–C1 + Rare/Compound)
export function classifyResolvedEntry(resolved, rawSegment, dictionary, modelMeta, compound) {
  const rareThreshold = modelMeta.rare_zipf_threshold ?? 4.0;
  const nt2Labels = modelMeta.nt2_levels || ["A1", "A2", "B1", "B2", "C1"];

  if (resolved && resolved.c !== null) {
    // Skip ultra-common function words (de, het, een, van, en...) so A1/A2 highlights stay focused on content words
    if (resolved.z >= 5.5) return null;

    const lvlLabel = nt2Labels[resolved.c];
    const cssKey = lvlLabel.toLowerCase();
    let definition = resolved.d;

    if (!definition) {
      const inflected = resolveInflectedUi(dictionary, rawSegment);
      const comp = !inflected ? (compound === undefined ? splitCompound(dictionary, rawSegment) : compound) : null;
      definition =
        inflected?.d ||
        comp?.d ||
        "NT2Lex vocabulary (no English gloss available)";
    }

    return {
      key: resolved.lemma,
      word: resolved.lemma,
      badge: lvlLabel,
      cssKey,
      cefrRank: resolved.c,
      sortRank: resolved.c,
      definition
    };
  }

  if (resolved && resolved.d && resolved.z > 0 && resolved.z < rareThreshold) {
    return {
      key: resolved.lemma,
      word: resolved.lemma,
      badge: `Rare · ${resolved.z}`,
      cssKey: "rare",
      cefrRank: 3,
      sortRank: 3.5,
      definition: resolved.d
    };
  }

  if (!resolved || !resolved.d) {
    if (compound === undefined) compound = splitCompound(dictionary, rawSegment);
    if (compound) {
      return {
        key: compound.lemma,
        word: compound.lemma,
        badge: "Compound",
        cssKey: "rare",
        cefrRank: 2,
        sortRank: 2.5,
        definition: compound.d
      };
    }
  }

  return null;
}

export function classifyVocabToken(segment, dictionary, modelMeta) {
  const resolved = resolveWithUiFallback(dictionary, segment);
  return classifyResolvedEntry(resolved, segment, dictionary, modelMeta);
}
