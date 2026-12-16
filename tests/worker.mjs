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
