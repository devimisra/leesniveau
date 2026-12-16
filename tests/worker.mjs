import assert from "node:assert/strict";
import fs from "node:fs";
import {analyze} from "../web/worker.js";
import {normalizeUpload} from "../web/uploads.js";
import {preparePassage, resolveEntry} from "../web/features.js";

const read = file => JSON.parse(fs.readFileSync(new URL("../web/" + file, import.meta.url), "utf8"));
const dict = read("dictionary.json");
const meta = read("model_meta.json");
const grade = text => analyze(text, dict, meta, rows => rows.map(() => 2));
const words = n => "fiets ".repeat(n).trim();

assert.equal((await grade("Ik lees en jij schrijft.")).stats.numWords, 5);
assert.equal((await grade("De minister stelde het besluit uit.")).stats.numWords, 6);
assert.equal((await grade("123...")).empty, true);
assert.equal(resolveEntry(dict, "kilo").c, 0);
assert.equal(resolveEntry(dict, "chocola").c, 0);
for (const city of ["Den Haag", "DEN HAAG", "den  haag", "Den\u00a0Haag"]) {
  const passage = await grade(`Ik woon in ${city}.`);
  assert.equal(passage.stats.numWords, 5);
  assert.equal(passage.annotatedHtml.match(/data-word="den haag"/g).length, 2);
  assert.ok(!passage.vocabItems.some(item => ["den", "haag"].includes(item.key)));
}
const mixed = await grade("Ik woon in Den Haag. Er staat een den in mijn tuin.");
const pine = mixed.vocabItems.find(item => item.key === "den");
assert.match(pine.definition, /pine tree/);
assert.equal(pine.sentence, "Er staat een den in mijn tuin.");
assert.doesNotMatch((await grade("Een den, haag en spar.")).annotatedHtml, /data-word="den haag"/);

// Check the actual per-token lookup as well as the automatic study list.
for (const name of ["Den Bosch", "Den Helder", "Hoek van Holland", "Alphen aan den Rijn",
                    "Leiden", "Kampen", "Bergen", "Houten"]) {
  const passage = await grade("Ik woon in " + name + ".");
  const entry = passage.contextLookups.find(item => item.lemma === name);
  assert.equal(entry?.tag, "Place name", name);
  const links = passage.annotatedHtml.match(/data-word="[^"]+"/g);
  assert.equal(links.length, name.split(" ").length, name);
  assert.ok(!passage.vocabItems.some(item => item.key === entry.key));
}
const surname = await grade("Mevrouw Van der Hoorn werkt in Den Haag.");
assert.equal(surname.contextLookups.find(i => i.tag === "Surname").lemma, "Van der Hoorn");

for (const [sentence, lemma, definition] of [
  ["De Tweede Kamer stemt vandaag.", "Tweede Kamer", /Dutch parliament/],
  ["Hij werkt bij het Rode Kruis.", "Rode Kruis", /^Red Cross$/],
  ["Het Romeinse Rijk was groot.", "Romeinse Rijk", /^Roman Empire$/],
  ["We bestuderen de Franse Revolutie.", "Franse Revolutie", /^French Revolution$/],
  ["Ze wonen in de Lage Landen.", "Lage Landen", /^Low Countries$/],
  ["De Verenigde Staten van Amerika.", "Verenigde Staten van Amerika", /^United States of America$/],
  ["Gemeenten maken zich steeds meer zorgen over de huur.", "zich zorgen maken", /^to worry/],
  ["Ik heb me zorgen gemaakt.", "zich zorgen maken", /^to worry/],
  ["Ze pleiten daarom voor steun.", "pleiten voor", /^to advocate for/],
  ["Ze pleiten voor steun.", "pleiten voor", /^to advocate for/],
  ["Een betaalbare huurwoning.", "huurwoning", /^rental property/],
  ["Betaalbare huurwoningen zijn schaars.", "huurwoning", /^rental property/],
  ["De bouwkosten zijn gestegen.", "stijgen", /^to rise, to increase/],
  ["De kosten stijgen.", "stijgen", /^to rise, to increase/],
  ["De huur steeg.", "stijgen", /^to rise, to increase/],
  ["De prijzen stegen.", "stijgen", /^to rise, to increase/],
  ["Nederlandse gemeenten werken samen.", "Nederlands", /^Dutch$/],
  ["Chinese steden groeien.", "Chinees", /^Chinese$/],
  ["Ik woon in Utrecht.", "wonen", /^to live/],
  ["Ik zet geld op de bank.", "bank", /^bank \(financial/],
  ["Ik werk bij de bank.", "bank", /^bank \(financial/],
  ["Rijk, provincie en gemeente.", "rijk", /^national government/],
  ["Europese landen.", "Europees", /^European$/],
  ["Waar woon je?", "wonen", /^to live/],
  ["Kijkers van het eerdere weekjournaal.", "kijker", /^viewer/],
  ["De privacywet heet de AVG.", "AVG", /\(GDPR\)$/],
  ["Wij eten AVG.", "AVG", /^meal of/],
  ["De Europese Economische Gemeenschap (EEG).", "EEG", /^European Economic Community$/],
  ["De arts maakt een EEG.", "EEG", /^electroencephalogram$/]
]) {
  const passage = await grade(sentence);
  const lookup = passage.contextLookups.find(i => i.lemma === lemma);
  assert.match(lookup?.meaning ?? "", definition, sentence);
  const item = passage.vocabItems.find(i => i.key === lookup.key);
  assert.equal(item?.definition, lookup.meaning, sentence);
  if (lookup.cssKey === "phrase") {
    assert.equal(item.cefrRank, undefined);
    const index = passage.contextLookups.indexOf(lookup);
    assert.equal(passage.annotatedHtml.split('hl-phrase" data-sent="0" data-context="' + index + '"').length - 1,
      lemma.split(" ").length, sentence);
  }
}
for (const [sentence, key, meaning] of [
  ["Zij leiden het team.", "leiden", /to lead/],
  ["Leiden zij het team?", "leiden", /to lead/],
  ["Een smalle steeg.", "steeg", /alley/],
  ["De vliegtuigen stijgen op.", "opstijgen", /take off|ascend/],
  ["Mijn kamer is klein.", "kamer", /room/],
  ["Ik slaap in de tweede kamer.", "kamer", /room/],
  ["Hij is rijk.", "rijk", /rich/],
  ["Zij is een Nederlandse.", "nederlandse", /Dutchwoman/],
  ["De Nederlandse woont hier.", "nederlandse", /Dutchwoman/],
  ["De Tweede, Kamer en zaal.", "kamer", /room/],
  ["Ik las een boek.", "las", /lezen/]
]) {
  const passage = await grade(sentence);
  assert.match(passage.vocabItems.find(item => item.key === key)?.definition ?? "", meaning, sentence);
}
for (const [sentence, parts] of [
  ["Daardoor lopen veel projecten vertraging op door gestegen bouwkosten.", ["lopen", "vertraging", "op"]],
  ["De trein loopt vertraging op door het weer.", ["loopt", "vertraging", "op"]],
  ["Ik loop vertraging op.", ["loop", "vertraging", "op"]],
  ["Wij liepen twintig minuten vertraging op.", ["liepen", "vertraging", "op"]],
  ["De trein heeft vertraging opgelopen.", ["vertraging", "opgelopen"]],
  ["Ik verwacht dat hij vertraging oploopt.", ["vertraging", "oploopt"]]
]) {
  const passage = await grade(sentence);
  const items = passage.vocabItems.filter(i => i.word === "vertraging oplopen");
  assert.equal(items.length, 1, sentence);
  assert.match(items[0].definition, /to experience a delay/);
  assert.equal(items[0].sentence, sentence);
  assert.ok(!passage.vocabItems.some(i => ["lopen", "oplopen", "vertraging", "weerlopen"].includes(i.word)));
  const tokens = [...passage.annotatedHtml.matchAll(/data-context="(\d+)">([^<]+)<\/span>/g)];
  assert.deepEqual(tokens.filter(m => passage.contextLookups[m[1]].key === items[0].key).map(m => m[2]), parts);
}
for (const sentence of ["Wij lopen met vertraging op het pad.", "Ze lopen, vertraging op de weg.",
                        "Ze lopen en er is vertraging op de weg.", "Wij lopen naar de trein. Vertraging op het spoor."]) {
  assert.ok(!(await grade(sentence)).vocabItems.some(i => i.word === "vertraging oplopen"), sentence);
}
const unrelated = await grade("Wij zorgen voor de kinderen. Zij maken plannen. Hij pleit tegen het voorstel.");
assert.ok(!unrelated.vocabItems.some(i => ["zich zorgen maken", "pleiten voor"].includes(i.word)));
const banks = await grade("De bank geeft rente op mijn spaargeld. Ik zit op de bank.");
const entries = banks.vocabItems.filter(i => i.word === "bank");
assert.equal(entries.length, 2);
assert.notEqual(entries[0].key, entries[1].key);
assert.match(entries.find(i => i.sentence.includes("rente")).definition, /financial/);
assert.match(entries.find(i => i.sentence.includes("zit")).definition, /sofa/);
const sameSentence = await grade("Ik zit op de bank, maar de bank geeft rente.");
assert.equal(sameSentence.vocabItems.filter(i => i.word === "bank").length, 2);
const unclear = await grade("Ik zie de bank.");
assert.match(unclear.vocabItems.find(i => i.word === "bank").definition, /bench.*financial/);

const first = "Dr. Jansen leest bijv. de krant.";
const result = await grade(first + " Deze kant-en-klare maaltijd is lekker. De minister stelde het besluit uit.");
assert.equal(result.sentenceTexts.length, 3);
assert.equal(result.vocabItems.find(i => i.key === "krant").sentence, first);
assert.equal(result.vocabItems.find(i => i.key === "uitstellen").sentence, "De minister stelde het besluit uit.");
assert.equal(result.annotatedHtml.match(/data-sep="uitstellen"/g).length, 2);
assert.equal((await grade(words(350))).chunkSummary, null);
assert.equal((await grade(words(351))).chunkSummary.chunkCount, 2);
assert.deepEqual(preparePassage(words(450), dict, meta).sections.map(c => c.words), [200,250]);
assert.deepEqual(preparePassage(words(180) + ". " + words(180), dict, meta).sections.map(c => c.words), [180,180]);
const repeated = "De minister stelde het besluit uit. ".repeat(80);
const weighted = await analyze(repeated, dict, meta, rows => {
  assert.equal(rows.length, 3);
  return [1, 1, 5];
});
assert.equal(weighted.predLabel, meta.labels[meta.thresholds.filter(t => t <= 1.6).length]);
assert.deepEqual(weighted.chunkSummary.levelDistribution, ["A2", "A2", "C2"]);
assert.equal(normalizeUpload("1\r\n00:00:00,000 --> 00:00:02,000\r\n<i>Ik ben\nheel blij.</i>", "srt"), "Ik ben heel blij.");
assert.equal(normalizeUpload("Een **boek** van [Jan](https://example.com).", "md"), "Een boek van Jan.");
console.log("Worker regression checks passed.");
