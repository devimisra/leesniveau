import assert from "node:assert/strict";
import fs from "node:fs";
import {analyze} from "../web/worker.js";

const read = file => JSON.parse(fs.readFileSync(new URL("../web/" + file, import.meta.url)));
const dict = read("dictionary.json"), meta = read("model_meta.json");
const grade = text => analyze(text, dict, meta, rows => rows.map(() => meta.thresholds[1]));
async function withheld(text, expected) {
  const result = await analyze(text, dict, meta, () => assert.fail("Unreliable passage reached the model"));
  assert.match(result.quality.reason, expected, text);
  assert.equal(result.predLabel, null);
  assert.equal(result.markerPercent, null);
  assert.equal(result.chunkSummary, null);
  assert.deepEqual(result.whyDrivers, []);
  return result;
}

for (const text of [
  "The train arrives on time.",
  "The meeting starts at nine tomorrow and everyone will be there to talk about the new project and the budget.",
  "Das ist ein langer Text auf Deutsch. Heute fahren wir mit dem Zug in die Stadt und treffen unsere Freunde.",
  "Je voudrais une tasse de café et un verre d’eau s’il vous plaît. Nous allons à la gare en bus.",
  "Hola, ¿cómo estás? Esta mañana vamos al supermercado y después vamos a preparar la comida en casa con los niños.",
  "Oggi andiamo al mercato e poi prepariamo il pranzo per tutta la famiglia. Vuoi venire con noi?",
  "Hoje vamos ao mercado e depois vamos preparar o almoço para toda a família. Você quer vir conosco?",
  "Ik lees. Сегодня мы идём на работу."
]) await withheld(text, /another language/);
assert.match((await grade("Привет как дела")).message, /Dutch/);
await withheld("xyzzy abcdefg qwerty", /dictionary/);
const short = await withheld("Ik lees abcxyz.", /20 words/);
assert.equal(short.quality.coverage, 2 / 3);
assert.equal(short.quality.recognized, 2);
assert.match(short.annotatedHtml, /word-token/);
assert.ok((await withheld("Ik hou van jou.", /20 words/)).vocabItems.some(item => item.word === "houden van"));

const words = n => Array.from({length:n}, (_, i) => ["Ik", "lees", "vandaag", "een", "boek"][i % 5]).join(" ");
await withheld(words(19), /20 words/);
for (const n of [20, 49, 50]) {
  const result = await grade(words(n));
  assert.ok(result.predLabel);
  assert.match(result.borderlineText, /Borderline/);
  assert.equal(result.quality.warnings.some(w => /Short sample/.test(w)), n < 50);
}
const partial = n => words(n) + " xyzzy".repeat(20 - n);
await withheld(partial(7), /dictionary/);
for (const n of [8, 14, 15]) {
  const result = await grade(partial(n));
  assert.ok(result.predLabel);
  assert.equal(result.quality.coverage, n / 20);
  assert.equal(result.quality.warnings.some(w => /dictionary/.test(w)), n < 15);
}
const mixed = await grade("Het is een mooie dag om naar het park te gaan. The train arrives at the station and everyone is waiting for the bus.");
assert.ok(mixed.predLabel);
assert.match(mixed.quality.warnings.join(" "), /mix languages/);
assert.match((await grade("fiets ".repeat(351))).quality.warnings.join(" "), /variety.*Long passage/);
console.log("Passage language, coverage and grading boundaries passed");
