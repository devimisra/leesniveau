import {languageHints} from "./language-data.js?v=1.10.1";
import {resolveEntry} from "./features.js?v=1.10.1";

const cues = Object.entries(languageHints).map(([lang, words]) => [lang, new Set(words)]);

// Count distinct cues so one repeated word or proper name cannot decide the language.
function languageSignal(unique) {
  let dutch = 0, foreign = 0;
  for (const [lang, lexicon] of cues) {
    let count = 0;
    for (const word of unique) if (lexicon.has(word)) count++;
    if (lang === "nl") dutch = count;
    else foreign = Math.max(foreign, count);
  }
  if (foreign >= 2 && foreign > 2 * dutch && foreign >= unique.size * 0.18) return "other";
  if (foreign >= 3 && foreign >= dutch && foreign >= unique.size * 0.12) return "mixed";
  return dutch ? "nl" : "unknown";
}

function mostlyNonLatin(text) {
  // Avoid allocating an array of every letter for long passages.
  if (!/[^\x00-\x7f]/.test(text)) return false;
  let balance = 0;
  for (const char of text) {
    if (/\p{L}/u.test(char)) balance += /\p{Script=Latin}/u.test(char) ? 1 : -1;
  }
  return balance < 0;
}

export function assessPassage(text, sentences, dict) {
  let total = 0, recognized = 0;
  const unique = new Set();
  for (const sentence of sentences) {
    for (const word of sentence.words) {
      unique.add(word.raw.toLowerCase());
      total++;
      // Reuse feature lookups except for conjunctions and separable verb
      // pairs, whose individual forms still need to be checked.
      const direct = word.sep || word.resolved === undefined ? resolveEntry(dict, word.raw) : word.resolved;
      if (direct) recognized++;
    }
  }
  const coverage = total ? recognized / total : 0;
  const language = languageSignal(unique);
  const warnings = [];
  let reason = "";
  if (language === "other" || mostlyNonLatin(text)) {
    reason = "This looks like another language. Try a passage written mainly in Dutch.";
  } else if (coverage < 0.4) {
    reason = "Too few words match the Dutch dictionary. Check the language and spelling.";
  } else if (total < 20) {
    reason = "Use at least 20 words for a reading estimate. You can still look up and save words below.";
  } else {
    if (total < 50) warnings.push("Short sample. Try 50 or more words for a more reliable estimate.");
    if (language === "mixed") warnings.push("The passage may mix languages. The level is less reliable.");
    if (coverage < 0.75) warnings.push("Many words are outside the dictionary. Treat the level as approximate.");
    if (unique.size < 5) warnings.push("Very little vocabulary variety. Try a more varied passage.");
  }
  return {recognized, coverage, language, reason, warnings};
}
