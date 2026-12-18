import { escapeHtml } from "./features.js?v=1.11.2";
import { normalizeUpload } from "./uploads.js?v=1.11.2";

const APP_VERSION = "1.11.2";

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
const levelDescEl = document.getElementById("levelDesc");
const scoreTextEl = document.getElementById("scoreText");
const gradeNoticeEl = document.getElementById("gradeNotice");
const cefrScaleEl = document.getElementById("cefrScale");
const whyPanelEl = document.getElementById("whyPanel");
const coverageEl = document.getElementById("dictionaryCoverage");
const coverageDetailEl = document.getElementById("coverageDetail");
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
const exportDeckBtn = document.getElementById("exportDeckBtn");
const exportStatus = document.getElementById("exportStatus");
let deckWorker = null;
const exportAnkiBtn = document.getElementById("exportAnkiBtn");
const exportCsvBtn = document.getElementById("exportCsvBtn");
const popupEl = document.getElementById("wordPopup");
const popupWordEl = document.getElementById("popupWord");
const popupMetaEl = document.getElementById("popupMeta");
const popupDefEl = document.getElementById("popupDef");
const popupCloseEl = document.getElementById("popupClose");
const popupStudyBtnEl = document.getElementById("popupStudyBtn");

let revision = 0;
let lookupId = 0;
let popupAnchor = null;
let popupScrollY = 0;
let ready = false;
let worker = null;
let studyText = "";
let lastVocabItems = [];
let lastSentenceTexts = [];
let lastContextLookups = [];
const customVocabMap = new Map();
const removedVocabKeys = new Set();
let activePopupItem = null;
let activeVocabFilter = "all";
let minCefrRank = 0; // Default: Show all (A1+)
let reqCounter = 0;
const pendingRequests = new Map();

function downloadBlob(content, mimeType, filename) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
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

// Keep dictionary punctuation consistent in lookups and exports without changing source sentences.
function formatDefinition(text) {
  return text.replace(/ *\u2014 */g, ", ");
}

function getVisibleVocabItems(vocabItems) {
  const base =
    activeVocabFilter === "all"
      ? vocabItems.filter(item => item.cssKey === "phrase" ? minCefrRank === 0 : (item.cefrRank ?? 2) >= minCefrRank)
      : vocabItems.filter(item => item.cssKey === activeVocabFilter);

  const visible = base.filter(item => !removedVocabKeys.has(item.key));
  const seen = new Set(visible.map(item => item.key));

  for (const item of customVocabMap.values()) {
    if (!seen.has(item.key) && !removedVocabKeys.has(item.key)) {
      visible.push(item);
      seen.add(item.key);
    }
  }
  return visible;
}

function applyVocabFilter() {
  if (learnerLevelSelectEl) {
    minCefrRank = Number(learnerLevelSelectEl.value);
  }

  document.querySelectorAll("#vocabFilterBar .filter-btn").forEach(btn => {
    if (btn.dataset.filter === "all") {
      btn.textContent = ALL_FILTER_LABELS[minCefrRank] || "Focus";
    }
    const selected = btn.dataset.filter === activeVocabFilter;
    btn.classList.toggle("active", selected);
    btn.setAttribute("aria-pressed", String(selected));
  });

  annotatedTextEl.dataset.filter = activeVocabFilter;
  annotatedTextEl.dataset.minimum = String(minCefrRank);
  renderVocabList(lastVocabItems);
}

function renderVocabList(vocabItems) {
  lastVocabItems = vocabItems;
  const filtered = getVisibleVocabItems(vocabItems);
  const totalAvailable = new Set([
    ...vocabItems.map(i => i.key),
    ...customVocabMap.keys()
  ]).size;

  vocabCountEl.textContent =
    filtered.length === totalAvailable
      ? String(filtered.length)
      : `${filtered.length} / ${totalAvailable}`;

  exportDeckBtn.disabled = Boolean(deckWorker) || filtered.length === 0;
  if (!deckWorker) exportStatus.hidden = true;
  exportAnkiBtn.disabled = filtered.length === 0;
  exportCsvBtn.disabled = filtered.length === 0;
  // Reuse unchanged rows when removing words or switching between filters.
  const existing = new Map(Array.from(vocabListEl.querySelectorAll(".vocab-item"),
    li => [li.querySelector("[data-remove-key]").dataset.removeKey, li]));
  const fragment = document.createDocumentFragment();

  if (totalAvailable === 0) {
    const li = document.createElement("li");
    li.textContent = "No highlighted vocabulary found. Click any word in the text to add it.";
    vocabListEl.replaceChildren(li);
    return;
  }

  if (filtered.length === 0) {
    const li = document.createElement("li");
    li.textContent = "No words match this filter. Click any word in the text to add it manually.";
    vocabListEl.replaceChildren(li);
    return;
  }

  for (const item of filtered) {
    const row = existing.get(item.key);
    if (row && row.vocabItem === item) {
      fragment.append(row);
      continue;
    }
    const li = document.createElement("li");
    li.vocabItem = item;
    li.className = "vocab-item";
    li.innerHTML =
      `<span class="vocab-item-text">` +
      `<span class="badge badge-${escapeHtml(item.cssKey)}">${escapeHtml(item.badge)}</span> ` +
      `<strong>${escapeHtml(item.word)}</strong>: ${escapeHtml(item.definition)}` +
      `</span>` +
      `<button type="button" class="vocab-remove-btn" data-remove-key="${escapeHtml(item.key)}" title="Remove from Study Vocabulary" aria-label="Remove ${escapeHtml(item.word)}">&times;</button>`;
    fragment.append(li);
  }
  vocabListEl.replaceChildren(fragment);
}

function syncPopupStudyBtn() {
  if (!popupStudyBtnEl || !activePopupItem) return;
  const inList = getVisibleVocabItems(lastVocabItems).some(
    item => item.key === activePopupItem.key
  );
  popupStudyBtnEl.textContent = inList
    ? "✓ In Study List (Remove)"
    : "+ Pin to Study List";
  popupStudyBtnEl.classList.toggle("is-added", inList);
}

const READY = "Ready. Paste Dutch text or drop a file below.";

function invalidate() {
  revision++;
  lookupId++;
  resultsSectionEl.hidden = true;
  popupEl.hidden = true;
  activePopupItem = null;
  popupAnchor = null;
  annotatedTextEl.replaceChildren();
  lastVocabItems = [];
  lastSentenceTexts = [];
  lastContextLookups = [];
  vocabListEl.replaceChildren();
  deckWorker?.terminate();
  deckWorker = null;
  exportStatus.hidden = true;
  exportDeckBtn.disabled = exportCsvBtn.disabled = exportAnkiBtn.disabled = true;
  fileInputEl.value = "";
  gradeBtn.disabled = !ready;
  if (ready) statusEl.textContent = READY;
  return revision;
}

function resetStudyList(text = "") {
  studyText = text;
  removedVocabKeys.clear();
  customVocabMap.clear();
  activeVocabFilter = "all";
}

async function runGrade() {
  const request = invalidate();
  const text = textInputEl.value.trim().normalize("NFC");
  if (!text) return;
  gradeBtn.disabled = true;
  try {
    await initialized;
    if (request !== revision) return;
    statusEl.textContent = "Analyzing text…";
    const res = await callWorker("ANALYZE", {text});
    if (request !== revision) return;
    if (studyText !== text) resetStudyList(text);
    if (res.empty) {
      statusEl.textContent = res.message;
      return;
    }
    statusEl.textContent = READY;
    const graded = Boolean(res.predLabel);
    levelBadgeEl.hidden = cefrScaleEl.hidden = whyPanelEl.hidden = !graded;
    levelBadgeEl.textContent = res.predLabel ?? "";
    levelBadgeEl.className = graded ? "level-badge level-" + res.predLabel.toLowerCase() : "";
    const {reason, warnings, coverage, recognized} = res.quality;
    gradeNoticeEl.textContent = reason || warnings.join(" ");
    gradeNoticeEl.hidden = !gradeNoticeEl.textContent;
    coverageEl.textContent = Math.round(100 * coverage) + "% dictionary coverage";
    coverageDetailEl.textContent = recognized + " of " + res.stats.numWords + (res.stats.numWords === 1 ? " word matched." : " words matched, including repeats.");
    if (levelDescEl) levelDescEl.textContent = res.levelDesc;
    scoreTextEl.textContent = res.borderlineText;
    scoreTextEl.hidden = !res.borderlineText;
    if (graded) markerEl.style.left = `${res.markerPercent}%`;

    wordCountEl.textContent = String(res.stats.numWords);
    avgSentLenEl.textContent = res.stats.avgSentLen.toFixed(1);
    a1a2PctEl.parentElement.hidden = b2PlusPctEl.parentElement.hidden = !graded;
    a1a2PctEl.textContent = graded ? `${Math.round(res.stats.a1a2Pct)}%` : "";
    b2PlusPctEl.textContent = graded ? `${Math.round(res.stats.b2PlusPct)}%` : "";

    renderChunkSummary(res.chunkSummary);
    renderWhyDrivers(res.predLabel, res.whyDrivers);
    lastSentenceTexts = res.sentenceTexts || [];
    lastContextLookups = res.contextLookups || [];
    annotatedTextEl.innerHTML = res.annotatedHtml;
    for (const item of res.vocabItems) item.definition = formatDefinition(item.definition);
    lastVocabItems = res.vocabItems;
    applyVocabFilter();
    resultsSectionEl.hidden = false;
  } catch (error) {
    if (request === revision) statusEl.textContent = `Could not grade text. ${error.message}`;
  } finally {
    if (request === revision) gradeBtn.disabled = !ready;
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

annotatedTextEl.addEventListener("click", async e => {
  const span = e.target.closest(".word-token");
  if (!span || !ready) return;

  const word = span.dataset.word || span.textContent.trim();
  if (!word) return;

  const sepLemma = span.dataset.sep || null;
  const id = ++lookupId;
  let info;
  try {
    info = lastContextLookups[span.dataset.context] ?? await callWorker("LOOKUP_WORD", { word, sepLemma });
  } catch (error) {
    if (id === lookupId) statusEl.textContent = `Lookup failed. ${error.message}`;
    return;
  }
  if (id !== lookupId || !span.isConnected) return;
  popupAnchor = span;
  popupScrollY = window.scrollY;
  annotatedTextEl.querySelector('[tabindex="0"]')?.setAttribute("tabindex", "-1");
  span.tabIndex = 0;
  popupWordEl.textContent = info.lemma;
  popupMetaEl.textContent = info.tag;
  const definition = formatDefinition(info.meaning);
  popupDefEl.textContent = definition;

  const sentIdx = Number(span.dataset.sent ?? -1);
  activePopupItem = {
    key: info.key,
    word: info.lemma,
    definition,
    badge: info.badge,
    cssKey: info.cssKey,
    cefrRank: info.cefrRank,
    sentence: sentIdx >= 0 ? (lastSentenceTexts[sentIdx] || "") : ""
  };
  syncPopupStudyBtn();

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
  if (e.detail === 0) popupCloseEl.focus({preventScroll: true});
});

function closePopup(restore = false) {
  lookupId++;
  popupEl.hidden = true;
  if (restore) popupAnchor?.focus({preventScroll: true});
}

popupCloseEl.addEventListener("click", () => closePopup(true));
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && !popupEl.hidden) closePopup(true);
});

annotatedTextEl.addEventListener("keydown", e => {
  const span = e.target.closest(".word-token");
  if (!span) return;
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    span.click();
  } else if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
    e.preventDefault();
    const next = e.key === "ArrowRight" ? span.nextElementSibling : span.previousElementSibling;
    if (next) {
      span.tabIndex = -1;
      next.tabIndex = 0;
      next.focus();
    }
  }
});

popupStudyBtnEl?.addEventListener("click", () => {
  if (!activePopupItem) return;
  const inList = getVisibleVocabItems(lastVocabItems).some(
    item => item.key === activePopupItem.key
  );
  if (inList) {
    removedVocabKeys.add(activePopupItem.key);
    customVocabMap.delete(activePopupItem.key);
  } else {
    removedVocabKeys.delete(activePopupItem.key);
    customVocabMap.set(activePopupItem.key, activePopupItem);
  }
  renderVocabList(lastVocabItems);
  syncPopupStudyBtn();
});

vocabListEl?.addEventListener("click", e => {
  const btn = e.target.closest(".vocab-remove-btn");
  if (!btn || !btn.dataset.removeKey) return;
  const key = btn.dataset.removeKey;
  removedVocabKeys.add(key);
  customVocabMap.delete(key);
  renderVocabList(lastVocabItems);
  if (activePopupItem && activePopupItem.key === key) {
    syncPopupStudyBtn();
  }
});

document.addEventListener("click", e => {
  if (!popupEl.contains(e.target) && !e.target.closest(".word-token")) {
    closePopup();
  }
});

window.addEventListener(
  "scroll",
  () => {
    // A scroll queued before a synchronous contextual lookup may arrive after it opens.
    if (!popupEl.hidden && window.scrollY !== popupScrollY) closePopup();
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

textInputEl.addEventListener("input", invalidate);
clearBtn.addEventListener("click", () => {
  textInputEl.value = "";
  resetStudyList();
  invalidate();
  renderChunkSummary(null);
  whyListEl.replaceChildren();
  popupWordEl.textContent = popupMetaEl.textContent = popupDefEl.textContent = "";
  textInputEl.focus();
});

function ankiItems() {
  const items = getVisibleVocabItems(lastVocabItems);
  // Keep the first field distinct when exporting two senses of one word.
  const counts = new Map(), seen = new Map();
  for (const {word} of items) counts.set(word, (counts.get(word) ?? 0) + 1);
  return items.map(item => {
    const n = (seen.get(item.word) ?? 0) + 1;
    seen.set(item.word, n);
    const front = counts.get(item.word) > 1 ? item.word + " (" + n + ")" : item.word;
    return {...item, front};
  });
}

exportDeckBtn.addEventListener("click", () => {
  const items = ankiItems();
  if (!items.length || deckWorker) return;
  exportDeckBtn.disabled = true;
  exportStatus.hidden = false;
  exportStatus.textContent = "Creating Anki deck…";
  function finish(message) {
    deckWorker?.terminate();
    deckWorker = null;
    exportDeckBtn.disabled = exportAnkiBtn.disabled;
    exportStatus.textContent = message;
  }
  function failed(error) {
    console.error("Anki export failed", error);
    finish("Could not create the deck. Try again or use Export TSV.");
  }
  try {
    const task = new Worker("./anki-worker.js?v=" + APP_VERSION);
    deckWorker = task;
    task.onerror = task.onmessageerror = error => {
      if (deckWorker === task) failed(error);
    };
    task.onmessage = ({data}) => {
      if (deckWorker !== task) return;
      if (data.error) return failed(data.error);
      downloadBlob(data.bytes, "application/octet-stream", "leesniveau_vocab.apkg");
      finish("Open the .apkg file in Anki to import " + items.length + (items.length === 1 ? " card." : " cards."));
    };
    task.postMessage(items);
  } catch (error) {
    failed(error);
  }
});

exportAnkiBtn.addEventListener("click", () => {
  const items = ankiItems();
  if (!items.length) return;
  const cleanTsv = val => String(val ?? "").replace(/[\t\r\n]+/g, " ").trim();
  const lines = items.map(item =>
    [item.front, item.definition, item.badge, item.sentence].map(cleanTsv).join("\t")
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
    const request = invalidate();
    try {
      const content = await file.text();
      if (request !== revision) return;
      textInputEl.value = normalizeUpload(content, ext);
      await runGrade();
    } catch (error) {
      if (request === revision) statusEl.textContent = `Could not read file. ${error.message}`;
    }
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

const offlineStatus = document.getElementById("offlineStatus");
async function setupOffline() {
  if (!("serviceWorker" in navigator)) {
    offlineStatus.textContent = " · Offline mode unavailable";
    return;
  }
  offlineStatus.textContent = " · Preparing offline mode…";
  const registration = await navigator.serviceWorker.register("./sw.js", {updateViaCache: "none"});
  const installing = registration.installing;
  if (installing) installing.addEventListener("statechange", () => {
    if (installing.state === "redundant" && !registration.active) {
      offlineStatus.textContent = " · Offline setup failed";
    }
  });
  await navigator.serviceWorker.ready;
  offlineStatus.textContent = " · Available offline";
}

setupOffline().catch(() => { offlineStatus.textContent = " · Offline setup failed"; });

async function bootstrap() {
  initWorker();
  const version = await callWorker("INIT");
  ready = true;
  gradeBtn.disabled = false;
  statusEl.textContent = READY;
  versionFooterEl.textContent = ` · App v${APP_VERSION} · Model v${version}`;
}

const initialized = bootstrap();
initialized.catch(error => {
  statusEl.textContent = `Could not finish loading. ${error.message}`;
});
