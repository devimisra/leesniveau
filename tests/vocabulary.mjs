// Test the shipped dictionary through the same annotation path as the browser.
import assert from "node:assert/strict";
import fs from "node:fs";
import {analyze} from "../web/worker.js";
import {nameOnly, formLemmas} from "../web/context-data.js";

const read = file => JSON.parse(fs.readFileSync(new URL("../web/" + file, import.meta.url), "utf8"));
const dict = read("dictionary.json");
const meta = read("model_meta.json");
const grade = text => analyze(text, dict, meta, rows => rows.map(() => 2));
const names = new Map(nameOnly.map(name => [name.toLowerCase(), name]));
for (const [form, lemma] of formLemmas) {
  assert.ok(dict[form] && dict[lemma], form);
  assert.ok(!names.has(form), form);
}

// Repeat the original beginner-level audit on every build. Genuine names
// are valid dictionary results, but should never become automatic A1 cards.
const nameGloss = /^a (?:hamlet in |village (?:in |and )|surname\b)/i;
for (const [word, [gloss, , level]] of Object.entries(dict)) {
  if (level == null || !gloss || gloss === "=") continue;
  assert.doesNotMatch(gloss, /^synonym of /i, word);
  if (level > 1 || !nameGloss.test(gloss)) continue;
  const name = names.get(word);
  assert.ok(name, word + " needs review");
  const passage = await grade(name + ".");
  assert.equal(passage.vocabItems.length, 0, word);
  assert.match(passage.contextLookups[0]?.tag ?? "", /^(Place name|Surname)$/, word);
}

for (const [sentence, word, expected] of [
  ["Er werd uitgegaan van groei.", "uitgaan van", /^to assume/],
  ["Wij gaan uit van groei.", "uitgaan van", /^to assume/],
  ["Ik ga ervan uit dat hij komt.", "uitgaan van", /^to assume/],
  ["We mogen ervan uitgaan dat het lukt.", "uitgaan van", /^to assume/],
  ["Zij werken onder streng toezicht.", "streng", /^strict$/],
  ["Ik koop een streng wol.", "streng", /^skein$/],
  ["De welvaart neemt toe.", "welvaart", /^prosperity, welfare$/],
  ["De overname gaat door.", "overname", /^takeover$/],
  ["Er zijn veel buitenlandse overnames.", "overname", /^takeover$/],
  ["Mijn ouders houden van dieren.", "ouders", /^parents$/],
  ["Mijn ouders houden van dieren.", "dieren", /^animals$/],
  ["Dieren leven in het bos.", "dieren", /^animals$/],
  ["Ik koop bloemen voor mijn moeder.", "bloemen", /^flowers$/],
  ["De vogels zingen in de tuin.", "vogels", /^birds$/],
  ["Zij viel van de fiets.", "viel", /^fell/],
  ["Viel je van de fiets?", "viel", /^fell/],
  ["Ik vond een boek.", "vond", /^found/],
  ["De huizenprijzen stegen vorig jaar.", "stijgen", /^to rise/],
  ["De prijzen van de huizen stegen.", "stijgen", /^to rise/],
  ["Wij liepen door de smalle stegen.", "stegen", /alleys/],
  ["De witte kat slaapt.", "witte", /^white$/],
  ["De straten zijn breed.", "straten", /street/],
  ["De winkels openden vanmorgen.", "vanmorgen", /this morning/],
  ["Ze opende de deur.", "opende", /open/],
  ["In de straat staan drie huizen.", "huizen", /house/],
  ["Er zijn veel landen.", "landen", /country/]
]) {
  const passage = await grade(sentence);
  const item = passage.vocabItems.find(i => i.word === word);
  assert.match(item?.definition ?? "", expected, sentence);
  assert.equal(item.sentence, sentence);
}

for (const text of ["We willen uitgaan vanavond.", "Ik ga uit, vanavond nog.",
                    "Het initiatief gaat uit van de buurt.", "Ik ga van huis."]) {
  const passage = await grade(text);
  assert.ok(!passage.contextLookups.some(i => i.lemma === "uitgaan van"), text);
}
const contrast = await grade("Wij willen uitgaan. Wij gaan uit van goed weer.");
assert.match(contrast.vocabItems.find(i => i.word === "uitgaan").definition, /to go out/);
assert.match(contrast.vocabItems.find(i => i.word === "uitgaan van").definition, /to assume/);

for (const [text, name, tag, meaning] of [
  ["In Dieren wonen veel dieren.", "Dieren", "Place name", "animals"],
  ["Vera Bosch woont in Den Bosch.", "Bosch", "Surname", null],
  ["Mevrouw Witte zag de witte kat.", "Witte", "Surname", "white"],
  ["Meneer Vogels keek naar de vogels.", "Vogels", "Surname", "birds"],
  ["Mevrouw Bloemen kocht bloemen.", "Bloemen", "Surname", "flowers"]
]) {
  const passage = await grade(text);
  const entry = passage.contextLookups.find(i => i.lemma === name);
  assert.equal(entry?.tag, tag, text);
  assert.ok(!passage.vocabItems.some(i => i.key === entry.key));
  if (meaning) assert.equal(passage.vocabItems.find(i => i.word === name.toLowerCase())?.definition, meaning);
  else assert.ok(!passage.vocabItems.some(i => i.word === name.toLowerCase()));
}
console.log("Dictionary and contextual vocabulary checks passed.");
