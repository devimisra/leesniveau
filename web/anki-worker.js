// A classic worker keeps the SQLite runtime off the UI thread and frees its
// memory after each download. Use the same asset version as the service worker.
const version = new URL(self.location.href).search;
const vendor = file => "./vendor/anki/" + file + version;
importScripts(vendor("sql-wasm.js"), vendor("fflate.js"));

// Stable IDs allow imports from different sessions to share a deck and note type.
const deckId = 1780000002011;
const modelId = 1780000002012;
const model = {
  id: modelId, name: "LeesNiveau Dutch", type: 0, mod: 1780000002, usn: -1,
  sortf: 0, did: deckId, tags: [], vers: [], latexPre: "", latexPost: "",
  flds: ["Dutch", "English", "Label", "Sentence"].map((name, ord) => ({
    name, ord, id: modelId + ord + 1, sticky: false, rtl: false, font: "Arial", size: 20, media: []
  })),
  tmpls: [{
    name: "Dutch to English", id: modelId + 5, ord: 0, did: null, bqfmt: "", bafmt: "",
    qfmt: '<div class="word" lang="nl">{{Dutch}}</div>',
    afmt: '{{FrontSide}}<hr id="answer"><div class="label">{{Label}}</div>' +
      '<div lang="en">{{English}}</div>{{#Sentence}}<div class="example" lang="nl">{{Sentence}}</div>{{/Sentence}}'
  }],
  req: [[0, "any", [0]]],
  css: [
    ".card {font: 20px/1.5 -apple-system, Arial, sans-serif; text-align:center; overflow-wrap:anywhere; padding:16px; max-width:640px; margin:auto}",
    ".word {font-size:1.35em; font-weight:650; margin:16px auto}",
    ".label {display:inline-block; background:#deedff; color:#154a87; border-radius:12px; font-size:.75em; padding:3px 10px; margin:6px auto 12px}",
    ".example {text-align:left; border-left:3px solid #538ed9; padding:5px 14px; font-size:.88em; margin-top:22px}"
  ].join("\n")
};

// Anki's legacy .apkg interchange format uses a version 11 SQLite collection.
// Only new cards are exported. There is no scheduling history or media.
function createCollection(db, now, count) {
  db.run(`
    CREATE TABLE col (id INTEGER PRIMARY KEY, crt INTEGER, mod INTEGER, scm INTEGER,
      ver INTEGER, dty INTEGER, usn INTEGER, ls INTEGER, conf TEXT, models TEXT,
      decks TEXT, dconf TEXT, tags TEXT);
    CREATE TABLE notes (id INTEGER PRIMARY KEY, guid TEXT, mid INTEGER, mod INTEGER,
      usn INTEGER, tags TEXT, flds TEXT, sfld INTEGER, csum INTEGER, flags INTEGER, data TEXT);
    CREATE TABLE cards (id INTEGER PRIMARY KEY, nid INTEGER, did INTEGER, ord INTEGER,
      mod INTEGER, usn INTEGER, type INTEGER, queue INTEGER, due INTEGER, ivl INTEGER,
      factor INTEGER, reps INTEGER, lapses INTEGER, left INTEGER, odue INTEGER,
      odid INTEGER, flags INTEGER, data TEXT);
    CREATE TABLE revlog (id INTEGER PRIMARY KEY, cid INTEGER, usn INTEGER, ease INTEGER,
      ivl INTEGER, lastIvl INTEGER, factor INTEGER, time INTEGER, type INTEGER);
    CREATE TABLE graves (usn INTEGER, oid INTEGER, type INTEGER);
  `);
  const deck = {
    id: deckId, name: "LeesNiveau", desc: "", mod: 1780000002, usn: -1, dyn: 0, conf: 1,
    collapsed: false, browserCollapsed: false, extendNew: 0, extendRev: 0,
    newToday: [0, 0], revToday: [0, 0], lrnToday: [0, 0], timeToday: [0, 0]
  };
  const conf = {curDeck: deckId, activeDecks: [deckId], curModel: modelId, nextPos: count + 1};
  db.run("INSERT INTO col VALUES (1, ?, ?, ?, 11, 0, 0, 0, ?, ?, ?, '{}', '{}')",
    [Math.floor(now / 1000), now, now, JSON.stringify(conf),
     JSON.stringify({[modelId]: model}), JSON.stringify({[deckId]: deck})]);
}

const encoder = new TextEncoder();
function digest(algorithm, value) {
  return crypto.subtle.digest(algorithm, encoder.encode(value));
}

async function identifiers({key, sentence, front}) {
  // GUIDs follow the sense and example, independent of filters or numbering.
  // Anki's duplicate check uses the first 32 bits of SHA-1 of the plain front.
  const [identity, checksum] = await Promise.all([
    digest("SHA-256", JSON.stringify(["LeesNiveau", key, sentence])),
    digest("SHA-1", front)
  ]);
  const guid = Array.from(new Uint8Array(identity, 0, 12), n => n.toString(16).padStart(2, "0")).join("");
  return {guid, checksum: new DataView(checksum).getUint32(0)};
}

function field(value) {
  // Notes are HTML. Keep pasted text, Anki sound/LaTeX markers and field
  // separators literal, even if they came from a subtitle or web page.
  return value.replace(/[\x00-\x1f]/g, " ").replace(/&/g, "&amp;")
    .replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\[/g, "&#91;");
}

async function buildDeck(items) {
  const SQL = await initSqlJs({locateFile: vendor});
  const db = new SQL.Database();
  const now = Date.now(), seconds = Math.floor(now / 1000);
  try {
    createCollection(db, now, items.length);
    db.run("BEGIN");
    const note = db.prepare("INSERT INTO notes VALUES (?, ?, ?, ?, -1, ?, ?, ?, ?, 0, '')");
    const card = db.prepare("INSERT INTO cards VALUES (?, ?, ?, 0, ?, -1, 0, 0, ?, 0, 0, 0, 0, 0, 0, 0, 0, '')");
    for (const [index, item] of items.entries()) {
      const {front, definition, badge, sentence} = item;
      const {guid, checksum} = await identifiers(item);
      const fields = [front, definition, badge, sentence].map(field).join("\x1f");
      const tag = badge.split(" · ")[0].replace(/\s+/g, "_");
      const id = now + index;
      note.run([id, guid, modelId, seconds, " " + tag + " ", fields, front, checksum]);
      card.run([id, id, deckId, seconds, index + 1]);
    }
    note.free();
    card.free();
    db.run("COMMIT");
    return fflate.zipSync({"collection.anki2": db.export(), media: fflate.strToU8("{}")});
  } finally {
    db.close();
  }
}

self.onmessage = async ({data}) => {
  try {
    const bytes = await buildDeck(data);
    self.postMessage({bytes}, [bytes.buffer]);
  } catch (error) {
    self.postMessage({error: error.message || "Deck creation failed"});
  }
};
