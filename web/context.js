import {expressions} from "./expressions.js?v=1.11.2";
// Display-only hints. Never change the tokens or features used to score a passage.
import {places, nouns, familyNames, givenNames, nameOnly} from "./context-data.js?v=1.11.2";

const nounHeads = new Set(nouns);
const familyNameSet = new Set(familyNames);
// Several short given names are also common sentence starters.
const givenNameSet = new Set(givenNames.filter(name =>
  !/^(De|Het|Een|Die|Dit|Dat|Met|Van|En|In|Op|Ik|Je|We|Zij|Er|Hij|Ja|Nu|Als|Ook)$/.test(name)));
const properOnly = new Map(nameOnly.map(name => [name.toLowerCase(), name]));
const titles = /^(meneer|mevrouw|heer|familie|dokter|professor|dhr|mw|dr)$/;
const risingSubject = /(?:prijzen|kosten|huren|lonen|cijfers|aantallen|tarieven|inkomsten|uitgaven|temperaturen|koersen|verkopen|percentages|waarden|rentes|aandelen|winsten|omzetten)$|^(prijs|huur|rente|temperatuur|aantal|vraag|loon)$/;
// Skip common headings and compass directions that also occur as place names.
const towns = new Set(places.filter(name =>
  !name.includes(" ") && !/^(Een|Echt|Oost|West|Zuid|Noord|Rijk)$/.test(name)));
const phrases = new Map();

function register(lemma, meaning, tag = "Phrase", ignoreCase = false) {
  const key = lemma.toLowerCase();
  phrases.set(key, {lemma, meaning, tag, ignoreCase});
}

for (const [phrase, meaning] of Object.entries(expressions)) {
  register(phrase, meaning, "Phrase", true);
}

for (const name of places) {
  if (name.includes(" ")) register(name, name + " (place in the Netherlands)", "Place name");
}
register("Den Haag", "The Hague", "Place name", true);
register("Den Bosch", "'s-Hertogenbosch (Den Bosch)", "Place name", true);
register("Den Helder", "Den Helder (city in the Netherlands)", "Place name", true);
register("Hoek van Holland", "Hook of Holland", "Place name", true);

for (const [name, meaning] of Object.entries({
  "Eerste Kamer": "Senate (upper house of the Dutch parliament)",
  "Tweede Kamer": "House of Representatives (lower house of the Dutch parliament)",
  "Rode Kruis": "Red Cross",
  "Zilveren Kruis": "Zilveren Kruis (Dutch health insurer)",
  "Europese Unie": "European Union",
  "Europese Economische Gemeenschap": "European Economic Community",
  "Verenigde Staten": "United States",
  "Verenigde Staten van Amerika": "United States of America",
  "Verenigd Koninkrijk": "United Kingdom",
  "Verenigde Naties": "United Nations",
  "Bondsrepubliek Duitsland": "Federal Republic of Germany",
  "Volksrepubliek China": "People’s Republic of China",
  "Nederlandse Antillen": "Netherlands Antilles",
  "West-Romeinse Rijk": "Western Roman Empire",
  "Oost-Romeinse Rijk": "Eastern Roman Empire",
  "Spaanse Rijk": "Spanish Empire",
  "Partij voor de Dieren": "Party for the Animals (Dutch political party)",
  "Romeinse Keizerrijk": "Roman Empire",
  "Romeinse Rijk": "Roman Empire",
  "Heilige Roomse Rijk": "Holy Roman Empire",
  "Britse Rijk": "British Empire",
  "Byzantijnse Rijk": "Byzantine Empire",
  "Ottomaanse Rijk": "Ottoman Empire",
  "Franse Revolutie": "French Revolution",
  "Eerste Wereldoorlog": "First World War",
  "Tweede Wereldoorlog": "Second World War",
  "Koude Oorlog": "Cold War",
  "Gouden Eeuw": "Golden Age",
  "Lage Landen": "Low Countries",
  "Middellandse Zee": "Mediterranean Sea",
  "Zwarte Zee": "Black Sea",
  "Adriatische Zee": "Adriatic Sea",
  "Egeïsche Zee": "Aegean Sea",
  "Ionische Zee": "Ionian Sea",
  "Ligurische Zee": "Ligurian Sea",
  "Golf van Mexico": "Gulf of Mexico",
  "Rode Zee": "Red Sea",
  "Atlantische Oceaan": "Atlantic Ocean",
  "Indische Oceaan": "Indian Ocean",
  "Stille Oceaan": "Pacific Ocean",
  "Olympische Spelen": "Olympic Games",
  "Oud en Nieuw": "New Year’s Eve and New Year’s Day"
})) register(name, meaning);

const starts = new Set([...phrases.keys()].map(name => name.split(" ")[0]));
const maxWords = Math.max(...[...phrases.keys()].map(name => name.split(" ").length));
const locationCue = /^(in|uit|naar|van|vanuit|richting|door|te|land|bij|rond|tussen|via|nabij|gemeente|stad|dorp|hanzestad|station|universiteit)$/;
const surnames = /^(Berg|Boom|Bos|Broek|Dijk|Dommelen|Gogh|Hoorn|Houten|Meer|Veen|Velde|Ven|Westen)$/;

const adjectives = new Map(Object.entries({
  Nederlandse: "Dutch", Franse: "French", Duitse: "German", Engelse: "English",
  Belgische: "Belgian", Vlaamse: "Flemish", Spaanse: "Spanish", Italiaanse: "Italian",
  Portugese: "Portuguese", Britse: "British", Amerikaanse: "American", Canadese: "Canadian",
  Turkse: "Turkish", Marokkaanse: "Moroccan", Chinese: "Chinese", Japanse: "Japanese",
  Russische: "Russian", Poolse: "Polish", Griekse: "Greek", Europese: "European",
  Romeinse: "Roman", Zwitserse: "Swiss", Zweedse: "Swedish", Oekraïense: "Ukrainian"
}).map(([word, meaning]) => [word.toLowerCase(), [word.replace(/ese$/, "ees").replace(/e$/, ""), meaning]]));

// Reviewed stems only. A present-tense form may also be another verb's past
// tense (e.g. "las" and "was"), so a general stem expansion is unsafe.
const firstPerson = new Map(Object.entries({
  woon: ["wonen", "to live, to reside"], werk: ["werken", "to work"],
  leer: ["leren", "to learn, to study"], fiets: ["fietsen", "to cycle"],
  loop: ["lopen", "to walk, to run"], kijk: ["kijken", "to look, to watch"],
  vraag: ["vragen", "to ask"], zoek: ["zoeken", "to look for, to search"],
  zit: ["zitten", "to sit"], doe: ["doen", "to do"], bel: ["bellen", "to call"],
  zet: ["zetten", "to put, to place"], slaap: ["slapen", "to sleep"], reis: ["reizen", "to travel"], hoop: ["hopen", "to hope"],
  koop: ["kopen", "to buy"], huur: ["huren", "to rent"], stuur: ["sturen", "to send, to steer"]
}));

function sense(lemma, meaning, tag) {
  return {lemma, meaning, tag, base: lemma.toLowerCase()};
}

// A subject, adverb or duration may separate parts of an expression.
// Keep intervening words clickable and stop at punctuation or a new clause.
const delay = {lemma: "vertraging oplopen", meaning: "to experience a delay, to be delayed", tag: "Phrase"};
const worry = {lemma: "zich zorgen maken", meaning: "to worry, to be concerned", tag: "Phrase"};
const assume = {lemma: "uitgaan van", meaning: "to assume, to take as a starting point", tag: "Phrase"};
const advocate = {lemma: "pleiten voor", meaning: "to advocate for, to call for", tag: "Phrase"};

const love = {lemma: "houden van", meaning: "to love, to be fond of", tag: "Phrase"};
const fancy = {lemma: "zin hebben in", meaning: "to feel like, to be in the mood for", tag: "Phrase"};
const right = {lemma: "gelijk hebben", meaning: "to be right, to be correct", tag: "Phrase"};
const lookForward = {lemma: "uitkijken naar", meaning: "to look forward to", tag: "Phrase"};
const have = /^(heb|hebt|heeft|hebben|had|hadden)$/;
const schedule = /^(project|projecten|vergadering|vergaderingen|bijeenkomst|afspraak|afspraken|gesprek|gesprekken|les|lessen|concert|programma|planning|schema|wedstrijden|wedstrijd|werkzaamheden|trein|operatie|evenement|debat|zitting|presentatie|repetitie|cursus|overleg)$/;
const late = sense("uitlopen", "to run late, to overrun the scheduled time", "Verb");

function markEveryday(lower, joined, matches) {
  // Permit selected intervening words without swallowing their own lookups.
  function after(i, skip) {
    let j = i + 1;
    while (joined[j] && j - i <= 5 && skip.test(lower[j])) j++;
    return joined[j] ? j : -1;
  }
  for (let i = 0; i < lower.length; i++) {
    if (matches[i]) continue;
    const word = lower[i], next = joined[i + 1] ? lower[i + 1] : "";
    if (/^(hou|houd|houdt|houden|hield|hielden|gehouden)$/.test(word)) {
      const j = after(i, /^(ik|je|jij|u|hij|ze|zij|we|wij|jullie|niet|ook|erg|heel|veel|echt|zo|meest|enorm|nog|steeds)$/);
      if (lower[j] === "van") matches[i] = matches[j] = love;
    } else if (have.test(word)) {
      const j = after(i, /^(ik|je|jij|u|hij|ze|zij|we|wij|jullie|veel|zo|wel|geen|nog|ook|altijd|helemaal|echt|weer|vaak|inderdaad|nu|al|weinig|erg|vandaag|toch|misschien|zeker|soms|enorm)$/);
      if (lower[j] === "zin" && joined[j + 1] && lower[j + 1] === "in") {
        matches[i] = matches[j] = matches[j + 1] = fancy;
      }
      if (lower[j] === "gelijk" && (!joined[j + 1] || /^(dat|met|over|maar|en|toen|want|omdat|in|gehad)$/.test(lower[j + 1]))) {
        matches[i] = matches[j] = right;
      }
    } else if (word === "zin" && have.test(next) && joined[i + 2] && lower[i + 2] === "in") {
      matches[i] = matches[i + 1] = matches[i + 2] = fancy;
    } else if (word === "gelijk" && have.test(next)) {
      matches[i] = matches[i + 1] = right;
    } else if (/^(kijk|kijkt|kijken|keek|keken)$/.test(word)) {
      const j = after(i, /^(ik|je|jij|u|hij|ze|zij|we|wij|jullie|erg|echt|al|nu|ook|enorm)$/);
      if (lower[j] === "uit" && joined[j + 1] && lower[j + 1] === "naar") {
        matches[i] = matches[j] = matches[j + 1] = lookForward;
      }
    } else if (/^(loop|loopt|lopen|liep|liepen|uitlopen|uitloopt|uitliep|uitliepen|uitgelopen)$/.test(word)) {
      const j = word.startsWith("uit") ? i : after(i, /^(iets|wel|heel|erg|weer|vaak|wat|een|beetje|kwartier|half|uur|minuten|flink|verder|soms|steeds|meestal|altijd|toch|helaas)$/);
      if (j !== i && lower[j] !== "uit") continue;
      if (joined[j + 1] && (lower[j + 1] === "op" ||
          (lower[j + 1] === "de" && joined[j + 2] && lower[j + 2] === "hand"))) continue;
      for (let k = i - 1; k >= 0 && i - k <= 6 && joined[k + 1]; k--) {
        if (/^(en|maar|dat|omdat|terwijl|want)$/.test(lower[k])) break;
        if (schedule.test(lower[k])) {
          matches[i] = matches[j] = late;
          break;
        }
      }
    }
  }
}

function markExpressions(lower, joined, matches) {
  function earlier(i, pattern, limit) {
    for (let j = i - 1; j >= 0 && i - j <= limit && joined[j + 1]; j--) {
      if (pattern.test(lower[j])) return j;
      if (/^(en|of|maar|want|dat|omdat|terwijl|met|zonder|na|door|bij|op|vanwege)$/.test(lower[j])) break;
    }
    return -1;
  }
  for (let i = 0; i < lower.length; i++) {
    const next = joined[i + 1] ? lower[i + 1] : "";
    // Keep uitgaan on its own for going out. Only join adjacent forms
    // with van or ervan, and avoid treating an initiative's source as an assumption.
    const prev = joined[i] ? lower[i - 1] : "";
    if (/^uit(gaan|gaat|ga|ging|gingen|gegaan|gaande)$/.test(lower[i])) {
      if (next === "van") matches[i] = matches[i + 1] = assume;
      else if (prev === "ervan") matches[i - 1] = matches[i] = assume;
    } else if (/^(ga|gaat|gaan|ging|gingen)$/.test(lower[i]) && joined[i + 2] &&
               !/^(initiatief|oproep|verzoek|dreiging|gevaar)$/.test(prev) &&
               ((next === "uit" && lower[i + 2] === "van") ||
                (next === "ervan" && lower[i + 2] === "uit"))) {
      matches[i] = matches[i + 1] = matches[i + 2] = assume;
    } else if (/^vertraging(en)?$/.test(lower[i])) {
      if (/^(oploop|oploopt|oplopen|opliep|opliepen|opgelopen)$/.test(next)) {
        matches[i] = matches[i + 1] = delay;
      } else if (next === "op") {
        const verb = earlier(i, /^(loop|loopt|lopen|liep|liepen)$/, 8);
        if (verb >= 0) matches[verb] = matches[i] = matches[i + 1] = delay;
      }
    } else if (lower[i] === "zorgen") {
      const pronoun = earlier(i, /^(me|mij|je|zich|ons)$/, 5);
      if (pronoun < 0) continue;
      const verb = /^(maken|maakt|maak|maakte|maakten|gemaakt)$/.test(next) ? i + 1 :
        earlier(pronoun, /^(maak|maakt|maken|maakte|maakten)$/, 4);
      if (verb >= 0) matches[verb] = matches[pronoun] = matches[i] = worry;
    } else if (/^(pleit|pleiten|pleitte|pleitten|gepleit)$/.test(lower[i])) {
      let j = i + 1;
      while (joined[j] && /^(daarom|nu|ook|al|langer|juist|steeds|weer|opnieuw|nadrukkelijk)$/.test(lower[j])) j++;
      if (joined[j] && lower[j] === "voor") matches[i] = matches[j] = advocate;
    }
  }
}

function wordSense(text, words, i, lower, joined) {
  const raw = words[i].raw, word = lower[i];
  const prev = joined[i] ? lower[i - 1] : "";
  const next = joined[i + 1] ? lower[i + 1] : "";
  // Names with no ordinary dictionary reading stay clickable and can be
  // pinned, but never receive a CEFR card from a coincidental word split.
  const proper = properOnly.get(word);
  if (proper) {
    const meaning = words[i].resolved?.d ?? proper;
    const tag = /^(?:a |an )?surname\b/i.test(meaning) ? "Surname" : "Place name";
    return {lemma: proper, meaning, tag};
  }
  if (familyNameSet.has(raw) && (titles.test(prev) || (prev && givenNameSet.has(words[i - 1].raw)))) {
    return {lemma: raw, meaning: "Family name", tag: "Surname"};
  }
  if (raw === "Maas" && prev === "de") {
    return {lemma: raw, meaning: "Meuse (river)", tag: "Place name"};
  }
  if (towns.has(raw) && (
    locationCue.test(prev) ||
    (!i && /^(ligt|heeft|is|telt|blijft)$/.test(next)) ||
    (words.length === 1 && /^(Leiden|Kampen|Bergen|Houten)$/.test(raw)) ||
    /\b[AN]\d+\s+$/.test(text.slice(Math.max(0, words[i].offset - 10), words[i].offset))
  )) {
    return {lemma: raw, meaning: raw + " (place name)", tag: "Place name"};
  }
  if (words[i].sep) return null;
  if (word === "streng" && next === "toezicht") return sense("streng", "strict", "Adjective");
  if (word === "streng" && /^(wol|breiwol|garen)$/.test(next)) return sense("streng", "skein", "Noun");
  // These noun entries also contain unrelated verb inflections in the dictionary.
  if (word === "welvaart" && /^(de|onze|hun|voor|van|meer|economische|groeiende)$/.test(prev)) {
    return sense("welvaart", "prosperity, welfare", "Noun");
  }
  if (word === "overnames" || (word === "overname" && /^(de|een|die|deze|buitenlandse|vijandige)$/.test(prev))) {
    return sense("overname", "takeover", "Noun");
  }
  if (/^huurwoning(en)?$/.test(word)) return sense("huurwoning", "rental property, rented home", "Noun");
  // The dictionary merges the verb with the plural of a noun meaning "stye".
  // Keep the separate verb opstijgen and the noun steeg (alley) intact.
  // A past tense can follow a compound subject (huizenprijzen) or a
  // subject with a modifier (de prijzen van de huizen).
  function rose() {
    if (risingSubject.test(prev) || /^(ik|wij|we|zij|ze|hij|jij)$/.test(prev)) return true;
    for (let j = i - 1; j >= 2 && i - j <= 4 && joined[j + 1]; j--) {
      if (lower[j] === "van" && joined[j]) return risingSubject.test(lower[j - 1]);
    }
    return false;
  }
  if (/^(stijgen|stijgt|stijgende?|gestegen)$/.test(word) ||
      (word === "stijg" && (prev === "ik" || /^(ik|je|jij)$/.test(next))) ||
      (/^(steeg|stegen)$/.test(word) && rose())) {
    return sense("stijgen", "to rise, to increase, to climb", "Verb");
  }
  if (firstPerson.has(word) && (prev === "ik" || /^(ik|jij|je)$/.test(next))) {
    return sense(...firstPerson.get(word), "Verb");
  }
  if (adjectives.has(word) && next &&
      !/^(was|is|heeft|werkt|woont|komt|ging|wil|kan|staat|gaat|zit|die|dat)$/.test(next) &&
      nounHeads.has(words[i + 1].resolved?.lemma ?? next)) {
    return sense(...adjectives.get(word), "Adjective");
  }
  // Restrict evidence to the current neighbourhood. Another occurrence can
  // have a different sense, even in the same sentence.
  function nearby(pattern, radius = 6) {
    for (const step of [-1, 1]) {
      for (let j = i + step; lower[j] && Math.abs(i - j) <= radius; j += step) {
        if (!joined[Math.max(j, j - step)] || lower[j] === word || /^(maar|want|terwijl)$/.test(lower[j])) break;
        if (pattern.test(lower[j])) return true;
      }
    }
    return false;
  }
  if (word === "zin" && /^(een|de|deze|die|lange|korte|eerste|laatste)$/.test(prev) &&
      nearby(/^(lees|leest|las|lezen|schrijf|schrijft|schreef|schrijven|vertalen|vertaal|alinea|boek|tekst|woorden)$/, 5)) {
    return sense("zin", "sentence", "Noun");
  }
  if (word === "regent") {
    let j = i;
    while (joined[j] && /^(nu|al|nog|steeds|weer|vaak|vandaag|hier|hard|zo|niet)$/.test(lower[j - 1])) j--;
    if ((joined[j] && lower[j - 1] === "het") ||
        (next === "het" && !/^(de|een|zijn|onze|koninklijke)$/.test(prev))) {
      return sense("regenen", "to rain, to be raining", "Verb");
    }
  }
  if (word === "gezet" && nearby(have, 10)) {
    if (nearby(/^(koffie|thee)$/, 2)) return sense("zetten", "to make or brew coffee or tea", "Verb");
    return sense("zetten", "to put, to place, to set down", "Verb");
  }
  if (/^bank(en)?$/.test(word)) {
    const preposition = joined[i - 1] && /^(de|een|mijn|onze|die)$/.test(prev) ? lower[i - 2] : "";
    const seat = nearby(/^(zit|zitten|zat|zaten|lig|ligt|liggen|plof|slaap|slaapt|zachte|bankstel|park|woonkamer|kussens?)$/, 4);
    const money = nearby(/^(geld|rente|spaar|betaal|euro|nederlandsche|hypothe|krediet|lening|lenen|leent|rekenin|pinnen|financi|stort|overschrijv|transactie)/);
    const employer = preposition === "bij" && nearby(/^(werk|werkt|werken|werkte|baan)$/, 4);
    if (!seat && (money || employer)) return sense("bank", "bank (financial institution)", "Finance");
    if (!money && (seat || preposition === "op")) return sense("bank", "bench, sofa or couch", "Seat");
    return sense("bank", "bench or sofa; bank (financial institution)", "Several meanings");
  }
  // An expansion often sits immediately outside parentheses, or before
  // a slash in a numbered directive. Keep normal phrase boundaries strict.
  if (raw === "AVG" || raw === "EEG") {
    const before = text.slice(Math.max(0, words[i].offset - 75), words[i].offset);
    const after = text.slice(words[i].offset + raw.length, words[i].offset + raw.length + 40);
    let meaning;
    if (raw === "AVG") {
      const law = "General Data Protection Regulation (GDPR)";
      const food = "meal of potatoes, meat and vegetables";
      if (/gegevensbescherming\s*\($/i.test(before) || /^\s*\(privacy/i.test(after)) meaning = law;
      else if (nearby(/^(aardappel|vlees|groente|eten|eet|maaltijd|koken)/)) meaning = food;
      else if (prev === "de" || nearby(/^(privacy|gegevens|persoons|bescherm|wet|regels|verordening|toestemming)/)) meaning = law;
      else meaning = law + "; " + food;
    } else {
      const community = "European Economic Community";
      const medical = "electroencephalogram";
      if (/(?:(?:gemeenschap(?:pen)?|verordening)\s*\(|\d+\/\d+\/)$/i.test(before)) meaning = community;
      else if (prev === "het" || nearby(/^(hersen|arts|epilep|neuro|ziekenhuis|patiënt|onderzoek|oor$)/)) meaning = medical;
      else if (prev === "de" || nearby(/^(europ|econom|gemeenschap|verdrag|landen|lidsta)/)) meaning = community;
      else meaning = community + "; " + medical;
    }
    return {lemma: raw, meaning, tag: "Abbreviation"};
  }
  if (raw === "Rijk" && /^(?:[A-Z].*e|.*se)$/.test(words[i - 1]?.raw ?? "") && prev) {
    return sense("rijk", "empire, realm", "Noun");
  }
  if (word === "rijk" && (prev === "het" ||
      (raw === "Rijk" && /^(provincie|gemeente)/.test(lower[i + 1])))) {
    return sense("rijk", raw === "Rijk" ? "national government, state" : "empire, realm", "Noun");
  }
  if (/^kijkers?$/.test(word) && nearby(/(journaal|televisie|uitzending|programma|serie|televisiekanaal|omroep|film|^tv$)/)) {
    return sense("kijker", "viewer (of a broadcast or film)", "Audience");
  }
  if (/^grensoverschrijdende?$/.test(word) && /(samenwerking|verkeer|handel|project|vervoer|dienst|betalingen)/.test(next)) {
    return sense("grensoverschrijdend", "cross-border, transnational", "Adjective");
  }
  if (word === "afstemming" && next === "tussen") return sense(word, "coordination, alignment", "Noun");
  return null;
}

// Longest match first, with real whitespace between words. Punctuation cannot
// silently turn adjacent list items into a name or an expression.
export function contextualLookups(text, words) {
  const lower = words.map(w => w.raw.toLowerCase());
  const joined = words.map((w, i) => i > 0 &&
    /^\s+$/.test(text.slice(words[i-1].offset + words[i-1].raw.length, w.offset)));
  const matches = new Array(words.length);
  markExpressions(lower, joined, matches);
  markEveryday(lower, joined, matches);
  for (let i = 0; i < words.length; i++) {
    if (matches[i]) continue;
    let match, end = i;
    if (starts.has(lower[i])) {
      let name = words[i].raw;
      for (let j = i + 1; joined[j] && !matches[j] && j < i + maxWords; j++) {
        name += " " + words[j].raw;
        const entry = phrases.get(name.toLowerCase());
        if (entry && (entry.ignoreCase || entry.lemma === name || name.toUpperCase() === name)) {
          match = entry;
          end = j;
        }
      }
    }
    if (!match && joined[i + 1] && /^(van|de)$/.test(lower[i])) {
      const particle = lower[i] === "van" && /^(der|den|de)$/.test(words[i + 1].raw);
      const last = i + (particle ? 2 : 1);
      const tail = words[last]?.raw;
      const family = lower[i] === "van" ? surnames.test(tail) || (particle && familyNameSet.has(tail)) :
        /^(Boer|Jonge|Vries|Groot)$/.test(tail);
      if (joined[last] && family) {
        const lemma = words.slice(i, last + 1).map(w => w.raw).join(" ");
        match = {lemma, tag: "Surname", meaning: "Dutch family name"};
        end = last;
      }
    }
    match ??= wordSense(text, words, i, lower, joined);
    if (match) {
      matches.fill(match, i, end + 1);
      i = end;
    }
  }
  return matches;
}
