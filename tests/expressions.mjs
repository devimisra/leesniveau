import assert from "node:assert/strict";
import fs from "node:fs";
import {analyze} from "../web/worker.js";
import {expressions} from "../web/expressions.js";

const read = file => JSON.parse(fs.readFileSync(new URL("../web/" + file, import.meta.url)));
const dict = read("dictionary.json"), meta = read("model_meta.json");
const grade = text => analyze(text, dict, meta, () => assert.fail("Short sample reached the model"));

// Enforce traceability offline. A matching row does not establish accuracy.
const review = fs.readFileSync(new URL("../docs/expressions.md", import.meta.url), "utf8");
const sources = new Set();
for (const row of review.split("\n").filter(line => line.startsWith("| ")).slice(2)) {
  const fields = row.split("|").slice(1, -1).map(field => field.trim());
  assert.equal(fields.length, 5, row);
  const [phrase, gloss, evidence, reference, notes] = fields;
  assert.ok(!sources.has(phrase), "Duplicate reference for " + phrase);
  assert.equal(gloss, expressions[phrase], "Review the gloss for " + phrase);
  assert.match(evidence, /^(Dictionary|Example|Guide|Indirect)$/, phrase);
  assert.match(reference, /\[[^\]]+\]\((?:https:\/\/[^\s)]+|#corpus-editions)\)/, phrase);
  if (evidence === "Indirect") assert.ok(notes, "Explain the evidence gap for " + phrase);
  sources.add(phrase);
}
assert.deepEqual(sources, new Set(Object.keys(expressions)));

// Exercise every component, including case, spacing, lookup and export data.
for (const [phrase, definition] of Object.entries(expressions)) {
  const sentence = phrase.toUpperCase().replaceAll(" ", "\u00a0") + ".";
  const result = await grade(sentence);
  assert.match(result.quality.reason, /20 words/, phrase);
  assert.deepEqual(result.contextLookups.map(item => item.lemma), [phrase], phrase);
  assert.equal(result.annotatedHtml.match(/data-context="0"/g)?.length, phrase.split(" ").length, phrase);
  assert.equal(result.vocabItems.length, 1, phrase);
  assert.equal(result.vocabItems[0].definition, definition, phrase);
  assert.equal(result.vocabItems[0].sentence, phrase.toUpperCase() + ".", phrase);
}

// Independent examples check meanings in context, inflection and split phrases.
for (const [text, lemma, expected] of [
  ["Een kind kan de was doen!", "een kind kan de was doen", /anyone can do it/],
  ["Ik moet de was doen.", "de was doen", /laundry/],
  ["Hij bleef er nog vele jaren wonen.", "nog vele jaren", /^many more years/],
  ["Dat valt mee.", "dat valt mee", /better than expected/],
  ["Dat valt tegen.", "dat valt tegen", /worse than expected/],
  ["Ik zie het niet zitten.", "ik zie het niet zitten", /don't think it'll work/],
  ["Het regent vandaag.", "regenen", /to rain/],
  ["Regent het nog?", "regenen", /to rain/],
  ["Omdat het nu al regent.", "regenen", /to rain/],
  ["Het regent pijpenstelen.", "het regent pijpenstelen", /pouring/],
  ["Ik hou van jou.", "houden van", /to love/],
  ["Houd je van muziek?", "houden van", /fond of/],
  ["We hielden erg van lezen.", "houden van", /to love/],
  ["Ik lees een lange zin.", "zin", /^sentence$/],
  ["Ik heb zin in koffie.", "zin hebben in", /to feel like/],
  ["Heb je nu al zin in de vakantie?", "zin hebben in", /mood for/],
  ["Ik heb gelijk.", "gelijk hebben", /to be right/],
  ["Je had toch gelijk!", "gelijk hebben", /to be right/],
  ["Het project loopt uit.", "uitlopen", /to run late/],
  ["De vergadering liep een uur uit.", "uitlopen", /to run late/],
  ["Ik kijk uit naar de vakantie.", "uitkijken naar", /look forward/],
  ["Ik heb koffie gezet.", "zetten", /brew/],
  ["Ik heb mijn fiets bij het station gezet.", "zetten", /to put/],
  ["Hoe gaat het met je?", "hoe gaat het met je", /how are you doing/],
  ["Hij was net op tijd.", "net op tijd", /just in time/],
  ["Dank je wel!", "dank je wel", /thank you very much/]
]) {
  const result = await grade(text);
  assert.match(result.contextLookups.find(item => item.lemma === lemma)?.meaning ?? "", expected, text);
}
for (const [text, excluded] of [
  ["De regent regeert.", "regenen"],
  ["Een oude regent bezocht het paleis.", "regenen"],
  ["Ik hou het stuur van de fiets vast.", "houden van"],
  ["Ik heb een zin in mijn boek gelezen.", "zin hebben in"],
  ["De bedragen zijn gelijk.", "gelijk hebben"],
  ["Ik heb gelijk een kaartje gekocht.", "gelijk hebben"],
  ["De bomen lopen uit.", "uitlopen"],
  ["De vergadering loopt uit op ruzie.", "uitlopen"],
  ["Het project loopt uit de hand.", "uitlopen"],
  ["Hij is gezet.", "zetten"],
  ["Ik kijk uit het raam.", "uitkijken naar"],
  ["Let op, tijd om te gaan!", "op tijd"]
]) {
  const result = await grade(text);
  assert.ok(!result.contextLookups.some(item => item.lemma === excluded), text);
}
console.log(Object.keys(expressions).length, "fixed expressions and independent usage checks passed");
