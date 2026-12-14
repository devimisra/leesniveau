import {
  splitSentences,
  extractFeaturesFromSentences,
  buildChunks,
  escapeHtml,
  LONG_TEXT_WORD_LIMIT
} from "./features.js?v=1.6.19";

const APP_VERSION = "1.6.19";
const SAMPLE_TEXTS = {
  a2:
    "Het NOS Journaal in Makkelijke Taal heeft minder onderwerpen dan de andere journaals. " +
    "De presentator geeft meer uitleg en er worden geen moeilijke woorden gebruikt. " +
    "Ook het tempo en het gebruik van beeld is rustiger. " +
    "Kijkers van het eerdere weekjournaal (NOS Nieuws van de Week) vinden dat prettig, zo blijkt uit hun reacties.",
  b2:
    "Nederlandse gemeenten maken zich steeds meer zorgen over het tekort aan betaalbare huurwoningen. " +
    "Hoewel het kabinet vorig jaar nieuwe maatregelen aankondigde om de woningbouw te versnellen, " +
    "lopen veel projecten vertraging op door gestegen bouwkosten en stikstofregels. " +
    "Woningcorporaties pleiten daarom voor snellere vergunningsprocedures en meer financiële steun vanuit Den Haag.",
  c1:
    "De toenemende verwevenheid van geopolitieke belangen en mondiale toeleveringsketens dwingt Europese beleidsmakers " +
    "tot een fundamentele heroverweging van hun industriestrategie. Waar decennialang werd uitgegaan van ongehinderde " +
    "marktintegratie als waarborg voor welvaart, verschuift de nadruk thans naar strategische autonomie, " +
    "technologische weerbaarheid en duurzame concurrentiekracht. Een doeltreffend wetgevingskader vereist derhalve " +
    "zorgvuldige afstemming tussen nationale begrotingsdiscipline, grensoverschrijdende kennissamenwerking " +
    "en streng toezicht op buitenlandse overnames binnen vitale infrastructuursectoren.",
};

const ALL_FILTER_LABELS = {
  0: "All (A1+)",
  1: "Focus (A2+)",
  2: "Focus (B1+)",
  3: "Focus (B2+)",
  4: "Focus (C1+)"
};

const statusEl = document.getElementById("status");
const versionFooterEl = document.getElementById("versionFooter");
const textInputEl = document.getElementById("textInput");
const gradeBtn = document.getElementById("gradeBtn");
const fileInputEl = document.getElementById("fileInput");
const dropZoneEl = document.getElementById("dropZone");
const clearBtn = document.getElementById("clearBtn");
const resultsSectionEl = document.getElementById("resultsSection");
const levelBadgeEl = document.getElementById("levelBadge");
const scoreTextEl = document.getElementById("scoreText");
const markerEl = document.getElementById("scoreMarker");
const wordCountEl = document.getElementById("wordCount");
const avgSentLenEl = document.getElementById("avgSentLen");
const a1a2PctEl = document.getElementById("a1a2Pct");
const b2PlusPctEl = document.getElementById("b2PlusPct");
const chunkSummaryBarEl = document.getElementById("chunkSummaryBar");
const chunkSummaryLabelEl = document.getElementById("chunkSummaryLabel");
const chunkBadgesEl = document.getElementById("chunkBadges");
const whyTargetLevelEl = document.getElementById("whyTargetLevel");
const whyListEl = document.getElementById("whyList");
const annotatedTextEl = document.getElementById("annotatedText");
const vocabListEl = document.getElementById("vocabList");
const vocabCountEl = document.getElementById("vocabCount");
const learnerLevelSelectEl = document.getElementById("learnerLevelSelect");
const heatmapToggleBtnEl = document.getElementById("heatmapToggleBtn");
const exportAnkiBtn = document.getElementById("exportAnkiBtn");
const exportCsvBtn = document.getElementById("exportCsvBtn");
const popupEl = document.getElementById("wordPopup");
const popupWordEl = document.getElementById("popupWord");
const popupMetaEl = document.getElementById("popupMeta");
const popupDefEl = document.getElementById("popupDef");
const popupCloseEl = document.getElementById("popupClose");

let ortSession = null;
let inputName = null;
let modelMeta = null;
let dictionary = null;
let worker = null;
let lastVocabItems = [];
let activeVocabFilter = "all";
let minCefrRank = 2; // Default: A2 -> focus B1+ (rank >= 2)
let heatmapEnabled = false;
let reqCounter = 0;
const pendingRequests = new Map();

function downloadBlob(content, mimeType, filename) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function rejectAllPending(err) {
  for (const [id, pending] of pendingRequests.entries()) {
    pendingRequests.delete(id);
    pending.reject(err);
  }
}

function callWorker(type, payload) {
  return new Promise((resolve, reject) => {
    const id = ++reqCounter;
    pendingRequests.set(id, { resolve, reject });
    worker.postMessage({ type, id, payload });
  });
}

function initWorker() {
  worker = new Worker(`./worker.js?v=${APP_VERSION}`, { type: "module" });
  worker.onerror = event => {
    const msg = event?.message || "Failed to load worker.js";
    rejectAllPending(new Error(`Worker error: ${msg}`));
  };
  worker.onmessageerror = () => {
    rejectAllPending(new Error("Worker message deserialization error"));
  };
  worker.onmessage = event => {
    const { id, payload, error } = event.data;
    const pending = pendingRequests.get(id);
    if (!pending) return;
    pendingRequests.delete(id);
    if (error) pending.reject(new Error(error));
    else pending.resolve(payload);
  };
}

function renderChunkSummary(chunkSummary) {
  if (!chunkSummaryBarEl || !chunkBadgesEl) return;

  if (
    !chunkSummary ||
    !Array.isArray(chunkSummary.levelDistribution) ||
    chunkSummary.levelDistribution.length <= 1
  ) {
    chunkSummaryBarEl.hidden = true;
    chunkBadgesEl.innerHTML = "";
    return;
  }

  if (chunkSummaryLabelEl) {
    chunkSummaryLabelEl.textContent = `Sections (${chunkSummary.chunkCount}):`;
  }
  chunkBadgesEl.innerHTML = chunkSummary.levelDistribution
    .map((lvl, idx) => {
      const lower = String(lvl).toLowerCase();
      return `<span class="chunk-badge level-${escapeHtml(lower)}">Section ${idx + 1}: <strong>${escapeHtml(lvl)}</strong></span>`;
    })
    .join("");
  chunkSummaryBarEl.hidden = false;
}

function renderWhyDrivers(predLabel, drivers) {
  if (!whyListEl || !whyTargetLevelEl) return;
  whyTargetLevelEl.textContent = predLabel;
  whyListEl.innerHTML = "";

  if (!drivers || drivers.length === 0) return;

  for (const d of drivers) {
    const row = document.createElement("div");
    row.className = "why-row";
    row.innerHTML = `
      <div class="why-main">
        <span class="why-label">${escapeHtml(d.label)}</span>
        <span class="why-val">${escapeHtml(d.valueText)}</span>
      </div>
      <div class="why-sub">
        <span>Typical ${escapeHtml(predLabel)} range: ${escapeHtml(d.rangeText)} (median ${escapeHtml(d.medianText)})</span>
        <span class="why-pill why-${escapeHtml(d.status)}">${escapeHtml(d.statusLabel)}</span>
      </div>
    `;
    whyListEl.appendChild(row);
  }
}

function wrapAnnotatedSentences(sentences) {
  if (!Array.isArray(sentences) || !sentences.length) return;
  const totalText = annotatedTextEl.textContent || "";
  if (totalText !== sentences.map(s => s.text).join("")) return;

  const wrapperFrag = document.createDocumentFragment();
  const nodes = Array.from(annotatedTextEl.childNodes);
  let nodeIdx = 0;
  let offsetInNode = 0;

  for (const sent of sentences) {
    const span = document.createElement("span");
    span.className = "sent-span";
    span.dataset.sentRank = String(sent.rank);
    if (sent.info) span.title = sent.info;

    let remaining = sent.text.length;
    while (remaining > 0 && nodeIdx < nodes.length) {
      const node = nodes[nodeIdx];
      const nodeText = node.textContent || "";
      const avail = nodeText.length - offsetInNode;

      if (avail <= remaining) {
        if (offsetInNode === 0) {
          span.appendChild(node);
        } else {
          span.appendChild(document.createTextNode(nodeText.slice(offsetInNode)));
        }
        remaining -= avail;
        nodeIdx++;
        offsetInNode = 0;
      } else {
        span.appendChild(
          document.createTextNode(nodeText.slice(offsetInNode, offsetInNode + remaining))
        );
        offsetInNode += remaining;
        remaining = 0;
      }
    }
    wrapperFrag.appendChild(span);
  }

  annotatedTextEl.replaceChildren(wrapperFrag);
}

function applySentenceHeatmap() {
  annotatedTextEl.querySelectorAll(".sent-span").forEach(span => {
    const sentRank = Number(span.dataset.sentRank ?? 0);
    const diff = sentRank - minCefrRank;
    span.classList.toggle("sent-stretch-1", diff === 1);
    span.classList.toggle("sent-stretch-2", diff >= 2);
  });
}

function getVisibleVocabItems(vocabItems) {
  if (activeVocabFilter === "all") {
    return vocabItems.filter(item => (item.cefrRank ?? 2) >= minCefrRank);
  }
  return vocabItems.filter(item => item.cssKey === activeVocabFilter);
}

function applyVocabFilter() {
  if (learnerLevelSelectEl) {
    minCefrRank = Number(learnerLevelSelectEl.value);
  }

  document.querySelectorAll("#vocabFilterBar .filter-btn").forEach(btn => {
    if (btn.dataset.filter === "all") {
      btn.textContent = ALL_FILTER_LABELS[minCefrRank] || "Focus";
    }
    btn.classList.toggle("active", btn.dataset.filter === activeVocabFilter);
  });

  annotatedTextEl.querySelectorAll(".word-token.hl").forEach(span => {
    if (activeVocabFilter === "all") {
      const rank = Number(span.dataset.cefrRank ?? 2);
      span.classList.toggle("dimmed-token", rank < minCefrRank);
    } else {
      const matches = span.classList.contains(`hl-${activeVocabFilter}`);
      span.classList.toggle("dimmed-token", !matches);
    }
  });

  applySentenceHeatmap();
  renderVocabList(lastVocabItems);
}

function renderVocabList(vocabItems) {
  lastVocabItems = vocabItems;
  const filtered = getVisibleVocabItems(vocabItems);

  vocabCountEl.textContent =
    filtered.length === vocabItems.length
      ? String(vocabItems.length)
      : `${filtered.length} / ${vocabItems.length}`;

  exportAnkiBtn.disabled = filtered.length === 0;
  exportCsvBtn.disabled = filtered.length === 0;
  vocabListEl.innerHTML = "";

  if (vocabItems.length === 0) {
    const li = document.createElement("li");
    li.textContent = "No highlighted vocabulary found in this passage.";
    vocabListEl.appendChild(li);
    return;
  }

  if (filtered.length === 0) {
    const li = document.createElement("li");
    li.textContent = "No vocabulary items match the selected level or filter.";
    vocabListEl.appendChild(li);
    return;
  }

  for (const item of filtered) {
    const li = document.createElement("li");
    li.innerHTML =
      `<span class="badge badge-${item.cssKey}">${escapeHtml(item.badge)}</span> ` +
      `<strong>${escapeHtml(item.word)}</strong>: ${escapeHtml(item.definition)}`;
    vocabListEl.appendChild(li);
  }
}

async function runOnnxScores(featureRows) {
  const cols = featureRows[0].length;
  const flat = new Float32Array(featureRows.length * cols);
  for (let r = 0; r < featureRows.length; r++) {
    flat.set(featureRows[r], r * cols);
  }
  const tensor = new ort.Tensor("float32", flat, [featureRows.length, cols]);
  const outputs = await ortSession.run({ [inputName]: tensor });
  const data = outputs[ortSession.outputNames[0]].data;
  return Array.from(data, v => Number(v));
}

async function runGrade() {
  const text = textInputEl.value.trim();
  if (!text || !ortSession || !dictionary || !modelMeta) return;

  gradeBtn.disabled = true;
  popupEl.hidden = true;

  try {
    const sentClauseLists = splitSentences(text);
    const overallExtraction = extractFeaturesFromSentences(sentClauseLists, dictionary, modelMeta);
    if (!overallExtraction) {
      resultsSectionEl.hidden = true;
      return;
    }

    const rows = [overallExtraction.features];
    if (overallExtraction.stats.numWords > LONG_TEXT_WORD_LIMIT) {
      const chunks = buildChunks(sentClauseLists);
      if (chunks.length > 1) {
        for (const chunk of chunks) {
          const ext = extractFeaturesFromSentences(chunk.sents, dictionary, modelMeta);
          if (ext) rows.push(ext.features);
        }
      }
    }

    const rawScores = await runOnnxScores(rows);
    const res = await callWorker("ANALYZE", { text, rawScores });

    if (res.empty) {
      resultsSectionEl.hidden = true;
      return;
    }

    activeVocabFilter = "all";
    levelBadgeEl.textContent = res.predLabel;
    levelBadgeEl.className = `level-badge level-${res.predLabel.toLowerCase()}`;
    scoreTextEl.textContent = res.scoreText;
    markerEl.style.left = `${res.markerPercent}%`;

    wordCountEl.textContent = String(res.stats.numWords);
    avgSentLenEl.textContent = res.stats.avgSentLen.toFixed(1);
    a1a2PctEl.textContent = `${Math.round(res.stats.a1a2Pct)}%`;
    b2PlusPctEl.textContent = `${Math.round(res.stats.b2PlusPct)}%`;

    renderChunkSummary(res.chunkSummary);
    renderWhyDrivers(res.predLabel, res.whyDrivers);
    annotatedTextEl.innerHTML = res.annotatedHtml;
    wrapAnnotatedSentences(res.sentences);
    lastVocabItems = res.vocabItems;
    applyVocabFilter();
    resultsSectionEl.hidden = false;
  } finally {
    gradeBtn.disabled = false;
  }
}

learnerLevelSelectEl?.addEventListener("change", () => {
  minCefrRank = Number(learnerLevelSelectEl.value);
  activeVocabFilter = "all";
  applyVocabFilter();
});

document.getElementById("vocabFilterBar")?.addEventListener("click", e => {
  const btn = e.target.closest(".filter-btn");
  if (!btn || !btn.dataset.filter) return;
  activeVocabFilter = btn.dataset.filter;
  applyVocabFilter();
});

heatmapToggleBtnEl?.addEventListener("click", () => {
  heatmapEnabled = !heatmapEnabled;
  heatmapToggleBtnEl.classList.toggle("active", heatmapEnabled);
  heatmapToggleBtnEl.setAttribute("aria-pressed", String(heatmapEnabled));
  heatmapToggleBtnEl.textContent = heatmapEnabled
    ? "Sentence Heatmap: On"
    : "Sentence Heatmap: Off";
  annotatedTextEl.classList.toggle("heatmap-on", heatmapEnabled);
});

annotatedTextEl.addEventListener("click", async e => {
  const span = e.target.closest(".word-token");
  if (!span || !dictionary) return;

  const word = span.dataset.word || span.textContent.trim();
  if (!word) return;

  const sepLemma = span.dataset.sep || null;
  const info = await callWorker("LOOKUP_WORD", { word, sepLemma });
  popupWordEl.textContent = info.lemma;
  popupMetaEl.textContent = info.tag;
  popupDefEl.textContent = info.meaning;

  const rect = span.getBoundingClientRect();
  popupEl.hidden = false;
  const popupW = popupEl.offsetWidth;
  const popupH = popupEl.offsetHeight;

  let left = rect.left;
  if (left + popupW > window.innerWidth - 12) {
    left = window.innerWidth - popupW - 12;
  }
  left = Math.max(12, left);

  let top = rect.bottom + 6;
  if (top + popupH > window.innerHeight - 12) {
    top = Math.max(12, rect.top - popupH - 6);
  }

  popupEl.style.top = `${top}px`;
  popupEl.style.left = `${left}px`;
});

popupCloseEl?.addEventListener("click", () => {
  popupEl.hidden = true;
});

document.addEventListener("click", e => {
  if (!popupEl.hidden && !popupEl.contains(e.target) && !e.target.closest(".word-token")) {
    popupEl.hidden = true;
  }
});

window.addEventListener(
  "scroll",
  () => {
    if (!popupEl.hidden) popupEl.hidden = true;
  },
  { passive: true }
);

document.querySelectorAll("[data-sample]").forEach(btn => {
  btn.addEventListener("click", () => {
    textInputEl.value = SAMPLE_TEXTS[btn.dataset.sample] || "";
    runGrade();
  });
});

textInputEl.addEventListener("keydown", e => {
  if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && !gradeBtn.disabled) {
    e.preventDefault();
    runGrade();
  }
});

gradeBtn.addEventListener("click", runGrade);

clearBtn.addEventListener("click", () => {
  textInputEl.value = "";
  resultsSectionEl.hidden = true;
  popupEl.hidden = true;
  renderChunkSummary(null);
  if (whyListEl) whyListEl.innerHTML = "";
  activeVocabFilter = "all";
  lastVocabItems = [];
  renderVocabList([]);
});

exportAnkiBtn.addEventListener("click", () => {
  const items = getVisibleVocabItems(lastVocabItems);
  if (!items.length) return;
  const cleanTsv = val => String(val ?? "").replace(/[\t\r\n]+/g, " ").trim();
  const lines = items.map(
    item =>
      `${cleanTsv(item.word)}\t${cleanTsv(item.definition)}\t${cleanTsv(item.badge)}\t${cleanTsv(item.sentence)}`
  );
  downloadBlob(lines.join("\n"), "text/tab-separated-values;charset=utf-8", "leesniveau_vocab.tsv");
});

exportCsvBtn.addEventListener("click", () => {
  const items = getVisibleVocabItems(lastVocabItems);
  if (!items.length) return;
  const escCsv = val =>
    `"${String(val ?? "").replace(/\r?\n+/g, " ").trim().replace(/"/g, '""')}"`;
  const rows = [
    "level,word,definition,context_sentence",
    ...items.map(
      item =>
        `${escCsv(item.badge)},${escCsv(item.word)},${escCsv(item.definition)},${escCsv(item.sentence)}`
    )
  ];
  downloadBlob(rows.join("\n"), "text/csv;charset=utf-8", "leesniveau_vocab.csv");
});

async function handleUploadedFile(file) {
  if (!file) return;
  const ext = file.name.split(".").pop().toLowerCase();
  if (["txt", "md", "srt"].includes(ext)) {
    textInputEl.value = await file.text();
    runGrade();
  } else {
    statusEl.textContent = `Unsupported file format (.${ext}). Paste text or upload .txt / .md / .srt.`;
  }
}

fileInputEl?.addEventListener("change", e => {
  const file = e.target.files?.[0];
  if (file) handleUploadedFile(file);
});

dropZoneEl?.addEventListener("dragover", e => {
  e.preventDefault();
  dropZoneEl.classList.add("dragover");
});

dropZoneEl?.addEventListener("dragleave", () => {
  dropZoneEl.classList.remove("dragover");
});

dropZoneEl?.addEventListener("drop", e => {
  e.preventDefault();
  dropZoneEl.classList.remove("dragover");
  const file = e.dataTransfer?.files?.[0];
  if (file) handleUploadedFile(file);
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).catch(() => {});
  });
}

async function fetchJsonStrict(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} loading ${url}`);
  return res.json();
}

(async function bootstrap() {
  try {
    initWorker();
    const [metaResp, dictResp, session] = await Promise.all([
      fetchJsonStrict(`./model_meta.json?v=${APP_VERSION}`),
      fetchJsonStrict(`./dictionary.json?v=${APP_VERSION}`),
      ort.InferenceSession.create(`./leesniveau_model.onnx?v=${APP_VERSION}`, {
        executionProviders: ["wasm"]
      })
    ]);

    modelMeta = metaResp;
    dictionary = dictResp;
    ortSession = session;
    inputName = ortSession.inputNames[0];

    statusEl.textContent = "Almost ready...";
    await callWorker("INIT", { dictionary, modelMeta });
    gradeBtn.disabled = false;
    statusEl.textContent = "Ready — paste Dutch text or drop a file below.";
    if (versionFooterEl) {
      versionFooterEl.textContent = ` · App v${APP_VERSION} · Model v${modelMeta.version}`;
    }
  } catch (err) {
    statusEl.textContent = `Could not finish loading: ${err.message}`;
  }
})();