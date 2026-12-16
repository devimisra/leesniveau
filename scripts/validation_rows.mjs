import fs from "node:fs";
import {preparePassage} from "../web/features.js";

const dictionary = JSON.parse(fs.readFileSync(new URL("../web/dictionary.json", import.meta.url), "utf8"));
const texts = JSON.parse(fs.readFileSync(0, "utf8"));
const rows = texts.map(text => {
  const {overall, sections} = preparePassage(text, dictionary, {});
  if (!overall) throw new Error("Unscorable training passage");
  return {features: overall.features, words: overall.stats.numWords, sections};
});
process.stdout.write(JSON.stringify(rows));
