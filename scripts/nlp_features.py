import json
import math
import unicodedata
import re
from pathlib import Path
import numpy as np

ROOT_DIR = Path(__file__).resolve().parent.parent
DATA_PATH = ROOT_DIR / "data" / "local_elg_cefr_nl.json"
EXTRA_DATA_PATH = ROOT_DIR / "data" / "extra_cefr_nl.json"
DICT_PATH = ROOT_DIR / "web" / "dictionary.json"
ONNX_PATH = ROOT_DIR / "web" / "leesniveau_model.onnx"
META_PATH = ROOT_DIR / "web" / "model_meta.json"
LOG_DIR = ROOT_DIR / "logs"

MODEL_VERSION = "1.7.0"
CEFR_ORDER = ["A1", "A2", "B1", "B2", "C1", "C2"]
NT2_LEVELS = ["A1", "A2", "B1", "B2", "C1"]
CEFR_MAP = {lvl: i for i, lvl in enumerate(CEFR_ORDER)}

# Non-negotiable 11-feature order required by web/leesniveau_model.onnx
FEATURES = [
    "avg_sent_len", "max_sent_len", "std_sent_len",
    "avg_word_len", "long_word_ratio", "maas_a2",
    "p10_zipf", "rare_word_ratio",
    "nt2_mean_first", "rare_nt2_oov_ratio", "common_nt2_oov_ratio",
]

ABBREV_RE = re.compile(
    r"\b(?:o\.a|bijv|d\.w\.z|i\.p\.v|m\.b\.v|m\.a\.w|t\.o\.v|t\.a\.v|"
    r"i\.v\.m|n\.a\.v|o\.b\.v|o\.i\.d|e\.d|enz|etc|nl|dr|drs|prof|"
    r"mr|ir|dhr|mw|mevr|fam|blz|pag|nr|ca|st|max|min|tel|a\.u\.b|s\.v\.p)\.",
    re.IGNORECASE,
)
SENT_SPLIT_RE = re.compile(r"[.!?]+(?:\s+|$)|\r?\n+")
CLAUSE_WORDS = set(
    "en maar want of dus omdat dat toen terwijl hoewel indien zodat waardoor waarbij als wanneer omtrent".split()
)
CLAUSE_PUNCTUATION = re.compile(r"[,;:()\u2013\u2014]")
WORD_RE = re.compile(r"[A-Za-zÀ-ÖØ-öø-ÿ]+(?:['-][A-Za-zÀ-ÖØ-öø-ÿ]+)*")
RARE_ZIPF_THRESHOLD = 4.0

SEPARABLE_PARTICLES = {
    "aan", "achter", "af", "bij", "binnen", "boven", "buiten", "door", "gelijk", "goed",
    "in", "langs", "mee", "mis", "na", "neer", "om", "onder", "op", "open", "over",
    "rond", "samen", "schoon", "stil", "tegen", "terug", "thuis", "toe", "tussen",
    "uit", "vast", "voor", "voort", "vrij", "weg", "weer",
}

AUX_OR_STOP_VERBS = {
    "zijn", "hebben", "worden", "kunnen", "moeten", "zullen", "willen", "mogen",
    "de", "het", "een", "dat", "die", "wat", "wie", "waar", "hoe",
}

VERB_INF_RE = re.compile(r"(?:en|aan|oen|ijn|ien)$")


def load_dictionary(dict_path: Path = DICT_PATH) -> dict:
    with open(dict_path, "r", encoding="utf-8") as f:
        return json.load(f)


def is_verb_infinitive(lemma: str) -> bool:
    return bool(VERB_INF_RE.search(lemma)) and len(lemma) >= 5


def is_capitalized(word: str) -> bool:
    return bool(word) and word[0] != word[0].lower() and word[0] == word[0].upper()


def _lookup_exact(lower: str, dictionary: dict):
    entry = dictionary.get(lower)
    if not entry:
        return None
    if entry[0] == "=":
        base_word = entry[1]
        ptr_c = entry[2]
        base = dictionary.get(base_word)
        if not base:
            return (lower, None, 0.0, ptr_c)
        c = ptr_c if ptr_c is not None else base[2]
        return (base_word, base[0], base[1] if base[1] is not None else 0.0, c)
    return (lower, entry[0], entry[1] if entry[1] is not None else 0.0, entry[2])


def resolve_entry(word: str, dictionary: dict):
    lower = word.lower().replace("’", "'")
    hit = _lookup_exact(lower, dictionary)
    if hit:
        return hit
    if lower.endswith("'s") and len(lower) > 3:
        hit = _lookup_exact(lower[:-2], dictionary)
        if hit:
            return hit
    if "-" in lower:
        hit = _lookup_exact(lower.replace("-", ""), dictionary)
        if hit:
            return hit
    return None


def _expand_stem_candidates(base: str, vowels: str) -> list[str]:
    out = [base]

    if len(base) >= 4 and base[-1] == base[-2] and base[-1] not in vowels:
        out.append(base[:-1])

    if (
        len(base) >= 3
        and base[-1] not in vowels
        and base[-2] in "aeou"
        and base[-3] not in vowels
    ):
        out.append(base[:-1] + base[-2] + base[-1])

    if base.endswith("el") and len(base) >= 4:
        out.append(base[:-2] + "eel")

    if base.endswith("v"):
        out.append(base[:-1] + "f")
    elif base.endswith("z"):
        out.append(base[:-1] + "s")
        if len(base) >= 3 and base[-2] in "aeou" and base[-3] not in vowels:
            out.append(base[:-2] + base[-2] + "s")

    if "ë" in base:
        clean = base.replace("ë", "e")
        out.append(clean)
        if clean.endswith("iel"):
            out.append(clean[:-3] + "ieel")
        elif clean.endswith("el"):
            out.append(clean[:-2] + "eel")

    return out


def resolve_inflected_ui(raw_word: str, dictionary: dict):
    lower = raw_word.lower().replace("’", "'")
    if len(lower) < 4:
        return None

    vowels = "aeiouy"
    candidates = []

    if lower.endswith("heden") and len(lower) >= 7:
        candidates.append(lower[:-5] + "heid")

    for dim in ("etjes", "pjes", "tjes", "jes", "etje", "pje", "tje", "je"):
        if lower.endswith(dim) and len(lower) - len(dim) >= 3:
            stem = lower[:-len(dim)]
            candidates.extend(_expand_stem_candidates(stem, vowels))

    for suf in ("de", "te", "d", "t"):
        if not lower.endswith(suf) or len(lower) - len(suf) < 5:
            continue
        body = lower[:-len(suf)]
        if body.startswith("ge") and len(body) >= 5:
            for s in _expand_stem_candidates(body[2:], vowels):
                candidates.append(s + "en")
        else:
            for part in SEPARABLE_PARTICLES:
                if body.startswith(part + "ge") and len(body) - len(part) - 2 >= 3:
                    inner = body[len(part) + 2:]
                    for s in _expand_stem_candidates(inner, vowels):
                        candidates.append(part + s + "en")

    for suf in ("ere", "ste", "er", "st", "en", "e", "s"):
        if not lower.endswith(suf) or len(lower) - len(suf) < 3:
            continue
        base = lower[:-len(suf)]
        candidates.extend(_expand_stem_candidates(base, vowels))
        if suf == "en" and base.endswith("ë"):
            candidates.append(base[:-1] + "e")

    seen = {lower}
    for cand in candidates:
        if cand in seen:
            continue
        seen.add(cand)
        hit = resolve_entry(cand, dictionary)
        if hit and hit[1]:
            return hit
    return None


def _resolve_compound_right(raw_part: str, dictionary: dict):
    direct = resolve_entry(raw_part, dictionary)
    if direct and direct[1]:
        return direct
    inflected = resolve_inflected_ui(raw_part, dictionary)
    if inflected and inflected[1]:
        return inflected
    return None


def split_compound(raw_word: str, dictionary: dict):
    if len(raw_word) < 6 or re.fullmatch(r"[A-Z0-9]+", raw_word):
        return None

    lower = raw_word.lower()
    for pref, gloss in (("her", "re-"), ("wan", "mis- / bad"), ("mis", "mis- / wrong")):
        if lower.startswith(pref) and len(lower) - len(pref) >= 4:
            stem = _resolve_compound_right(lower[len(pref):], dictionary)
            if stem and stem[1] and stem[2] >= 2.5:
                return (lower, f"{pref}- ({gloss}) + {stem[0]} ({stem[1]})", stem[2])

    linkers = ("", "s", "e", "en")
    best = None
    best_score = -1.0

    for i in range(3, len(lower) - 2):
        left_res = resolve_entry(lower[:i], dictionary)
        if not left_res or not left_res[1] or left_res[2] < 2.5:
            continue

        for linker in linkers:
            if linker and not lower.startswith(linker, i):
                continue
            right_raw = lower[i + len(linker):]
            if len(right_raw) < 3:
                continue

            right_res = _resolve_compound_right(right_raw, dictionary)
            if not right_res or not right_res[1] or right_res[2] < 2.5:
                continue

            score = left_res[2] + right_res[2] + (0.2 if linker == "" else 0.0)
            if best is None or score > best_score:
                best_score = score
                best = (
                    lower,
                    f"{left_res[0]} ({left_res[1]}) + {right_res[0]} ({right_res[1]})",
                    min(left_res[2], right_res[2]),
                )

    return best


def find_separable_matches(clause_words: list[str], dictionary: dict):
    matches = {}
    if len(clause_words) < 2:
        return matches

    last_idx = len(clause_words) - 1
    particle_lower = clause_words[last_idx].lower()
    if particle_lower not in SEPARABLE_PARTICLES:
        return matches

    for i in range(last_idx):
        raw_verb = clause_words[i]
        verb_lower = raw_verb.lower()
        if verb_lower in SEPARABLE_PARTICLES:
            continue

        verb_resolved = resolve_entry(raw_verb, dictionary)
        stem_lemmas = []
        if verb_resolved and is_verb_infinitive(verb_resolved[0]):
            stem_lemmas.append(verb_resolved[0])

        for suf in ("ten", "den", "te", "de", "t"):
            if verb_lower.endswith(suf) and len(verb_lower) - len(suf) >= 3:
                root = verb_lower[:-len(suf)]
                stem_lemmas.append(root + "en")
                if len(root) >= 2 and root[-1] == root[-2]:
                    stem_lemmas.append(root[:-1] + "en")

        for stem in stem_lemmas:
            if stem in AUX_OR_STOP_VERBS:
                continue
            candidate = particle_lower + stem
            comp_hit = _lookup_exact(candidate, dictionary)
            if comp_hit and (bool(comp_hit[1]) or comp_hit[3] is not None):
                merged_len = len(raw_verb) + len(clause_words[last_idx])
                matches[i] = (comp_hit, merged_len, "verb")
                matches[last_idx] = (comp_hit, merged_len, "particle")
                return matches

    return matches


def split_sentence_clauses(sentence_str: str) -> list[list[str]]:
    clauses, clause = [], []
    last = 0
    for match in WORD_RE.finditer(sentence_str):
        word = match.group()
        boundary = word.lower() in CLAUSE_WORDS
        if boundary or CLAUSE_PUNCTUATION.search(sentence_str, last, match.start()):
            if clause:
                clauses.append(clause)
            clause = []
        if not boundary:
            clause.append(word)
        last = match.end()
    if clause:
        clauses.append(clause)
    return clauses


def split_sentences(text: str) -> list[list[list[str]]]:
    cleaned = unicodedata.normalize("NFC", text).strip().replace("’", "'")
    cleaned = ABBREV_RE.sub(lambda m: m.group(0).replace(".", "·"), cleaned)
    raw_sentences = [s.strip() for s in SENT_SPLIT_RE.split(cleaned) if s.strip()]
    return [clauses for s in raw_sentences if (clauses := split_sentence_clauses(s))]


def extract_features_with_count(text: str, dictionary: dict) -> tuple[list[float], int]:
    sent_clause_lists = split_sentences(text)
    sent_lengths = []
    merged_tokens = []

    for clauses in sent_clause_lists:
        sent_word_count = 0
        tok_idx_in_sent = 0
        for clause_words in clauses:
            sep_matches = find_separable_matches(clause_words, dictionary)
            for i, w in enumerate(clause_words):
                sep = sep_matches.get(i)
                if sep:
                    comp_hit, merged_len, role = sep
                    if role == "particle":
                        continue
                    sent_word_count += 1
                    merged_tokens.append((merged_len, w, comp_hit, None, tok_idx_in_sent))
                    tok_idx_in_sent += 1
                else:
                    sent_word_count += 1
                    resolved = resolve_entry(w, dictionary)
                    comp = None
                    if not resolved or (not resolved[1] and resolved[2] <= 0):
                        comp = split_compound(w, dictionary)
                    merged_tokens.append((len(w), w, resolved, comp, tok_idx_in_sent))
                    tok_idx_in_sent += 1
        if sent_word_count > 0:
            sent_lengths.append(sent_word_count)

    num_words = len(merged_tokens)
    num_sents = len(sent_lengths)
    if num_words == 0 or num_sents == 0:
        return [0.0] * len(FEATURES), 0

    avg_sent_len = num_words / num_sents
    max_sent_len = float(max(sent_lengths))
    std_sent_len = float(np.std(sent_lengths))
    avg_word_len = sum(t[0] for t in merged_tokens) / num_words
    long_word_ratio = sum(1 for t in merged_tokens if t[0] >= 10) / num_words

    unique_lemmas = set()
    valid_zipf = []
    nt2_first_scores = []
    rare_nt2_oov = 0
    common_nt2_oov = 0

    for _, raw_w, resolved, comp, tok_idx in merged_tokens:
        if resolved:
            lemma, _, z, c = resolved
            unique_lemmas.add(lemma)
            eff_z = z if z > 0 else (comp[2] if comp else 0.0)
            if eff_z > 0:
                valid_zipf.append(eff_z)
            if c is not None:
                nt2_first_scores.append(c)
            elif eff_z > 0 and eff_z >= RARE_ZIPF_THRESHOLD:
                common_nt2_oov += 1
            else:
                rare_nt2_oov += 1
        elif comp:
            unique_lemmas.add(comp[0])
            valid_zipf.append(comp[2])
            if comp[2] >= RARE_ZIPF_THRESHOLD:
                common_nt2_oov += 1
            else:
                rare_nt2_oov += 1
        else:
            unique_lemmas.add(raw_w.lower())
            if not (tok_idx > 0 and is_capitalized(raw_w)):
                rare_nt2_oov += 1

    if num_words > 1 and len(unique_lemmas) < num_words:
        log_n = math.log(num_words)
        maas_a2 = (log_n - math.log(len(unique_lemmas))) / (log_n * log_n)
    else:
        maas_a2 = 0.0

    if valid_zipf:
        p10_zipf = float(np.percentile(valid_zipf, 10))
        rare_word_ratio = sum(1 for z in valid_zipf if z < RARE_ZIPF_THRESHOLD) / len(valid_zipf)
    else:
        p10_zipf, rare_word_ratio = 0.0, 0.0

    nt2_mean_first = sum(nt2_first_scores) / len(nt2_first_scores) if nt2_first_scores else 4.0

    values = [
        avg_sent_len, max_sent_len, std_sent_len,
        avg_word_len, long_word_ratio, maas_a2,
        p10_zipf, rare_word_ratio,
        nt2_mean_first, rare_nt2_oov / num_words, common_nt2_oov / num_words,
    ]
    return values, num_words


def extract_features(text: str, dictionary: dict) -> list[float]:
    return extract_features_with_count(text, dictionary)[0]


def extract_features_dict(text: str, dictionary: dict) -> dict[str, float | int]:
    values, num_words = extract_features_with_count(text, dictionary)
    row = dict(zip(FEATURES, values))
    row["num_words"] = num_words
    return row
