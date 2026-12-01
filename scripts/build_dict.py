import csv
import json
import re
from wordfreq import zipf_frequency

WIKT_PATH = "../data/kaikki.org-dictionary-Dutch.jsonl"
NT2_PATH = "../data/NT2Lex-CGN-v01.tsv"
OUTPUT_FILE = "../web/dictionary.json"
NT2_LEVELS = ["A1", "A2", "B1", "B2", "C1"]

MAX_GLOSSES = 3
MAX_DEF_CHARS = 95
POS_PRIORITY = {"noun": 0, "adj": 1, "adv": 2, "verb": 3}
FORM_OF_PREFIXES = (
    "plural of ",
    "inflection of ",
    "past tense of ",
    "past participle of ",
    "present participle of ",
    "diminutive of ",
    "comparative of ",
    "superlative of ",
    "alternative spelling of ",
    "alternative form of ",
)


def parse_num(val):
    if not val or val == "-":
        return 0.0
    try:
        return float(val)
    except ValueError:
        return 0.0


def clean_gloss(raw: str) -> str:
    text = re.sub(r"\s+", " ", raw).strip()
    trimmed = re.sub(r"\s*\([^()]*\)\s*$", "", text).strip()
    if len(trimmed) >= 3:
        text = trimmed
    return text.rstrip(".:;")


def extract_form_of_target(raw_text: str) -> str | None:
    lower = raw_text.strip().lower()
    for prefix in FORM_OF_PREFIXES:
        if lower.startswith(prefix):
            rest = lower[len(prefix):].strip()
            rest = re.sub(r"\s*\([^()]*\)\s*$", "", rest).strip().rstrip(".:;,")
            if rest and " " not in rest and any(ch.isalpha() for ch in rest):
                return rest
    return None


def is_redundant_gloss(candidate: str, existing: list[str]) -> bool:
    cand_norm = candidate.lower()
    if cand_norm.startswith(FORM_OF_PREFIXES):
        return True
    for prev in existing:
        prev_norm = prev.lower()
        if cand_norm == prev_norm:
            return True
        if cand_norm.startswith(prev_norm + " (") or prev_norm.startswith(cand_norm + " ("):
            return True
    return False


def format_gloss_list(glosses: list[str]) -> str:
    chosen = []
    total_len = 0
    for g in glosses:
        sep_len = 2 if chosen else 0
        if chosen and total_len + sep_len + len(g) > MAX_DEF_CHARS:
            continue
        chosen.append(g)
        total_len += sep_len + len(g)
        if len(chosen) >= MAX_GLOSSES:
            break
    return "; ".join(chosen)


print("1. Pass 1: Reading Wiktionary entries...")
raw_defs: dict[str, list[tuple[int, str]]] = {}
lemma_links: dict[str, list[str]] = {}

with open(WIKT_PATH, "r", encoding="utf-8") as f:
    for line in f:
        data = json.loads(line)
        word = data.get("word", "").strip().lower()

        if not word or " " in word or word.startswith("-") or word.endswith("-"):
            continue
        if not any(ch.isalpha() for ch in word):
            continue

        for sense in data.get("senses", []):
            form_of = sense.get("form_of") or sense.get("alt_of")
            glosses = sense.get("glosses", [])

            if form_of:
                target = form_of[0].get("word", "").strip().lower()
                if target and target != word and " " not in target:
                    targets = lemma_links.setdefault(word, [])
                    if target not in targets:
                        targets.append(target)
            elif glosses:
                raw_text = glosses[0].strip()
                if not raw_text or raw_text.endswith(":"):
                    continue
                inferred_target = extract_form_of_target(raw_text)
                if inferred_target:
                    if inferred_target != word:
                        targets = lemma_links.setdefault(word, [])
                        if inferred_target not in targets:
                            targets.append(inferred_target)
                    continue
                cleaned = clean_gloss(raw_text)
                if not cleaned:
                    continue
                pos_rank = POS_PRIORITY.get(data.get("pos", ""), 4)
                bucket = raw_defs.setdefault(word, [])
                existing_texts = [g for _, g in bucket]
                if len(bucket) < MAX_GLOSSES + 4 and not is_redundant_gloss(cleaned, existing_texts):
                    bucket.append((pos_rank, cleaned))

base_defs = {
    word: formatted
    for word, g_list in raw_defs.items()
    if (formatted := format_gloss_list([g for _, g in sorted(g_list, key=lambda x: x[0])]))
}

print(f"   Found {len(base_defs)} base lemmas and {len(lemma_links)} words with inflection links.")

print("2. Pass 2: Reading NT2Lex-CGN-v01.tsv (first-appearance CEFR levels)...")
nt2_freq = {}
with open(NT2_PATH, "r", encoding="utf-8") as f:
    reader = csv.DictReader(f, delimiter="\t")
    for row in reader:
        word = (row.get("word") or "").strip().lower()
        if not word or " " in word or "[" in word or not any(ch.isalpha() for ch in word):
            continue
        if word not in nt2_freq:
            nt2_freq[word] = [0.0] * 5
        for i, lvl in enumerate(NT2_LEVELS):
            nt2_freq[word][i] += parse_num(row.get(f"F@{lvl}"))

nt2_first = {
    word: next(i for i, fv in enumerate(freqs) if fv > 0)
    for word, freqs in nt2_freq.items()
    if sum(freqs) > 0
}
print(f"   Extracted {len(nt2_first)} single-word NT2Lex lemmas.")


def resolve_base(start_word, first_target):
    seen = {start_word}
    curr = first_target
    while curr not in base_defs and curr in lemma_links and curr not in seen:
        seen.add(curr)
        curr = lemma_links[curr][0]
    return curr if (curr in base_defs and curr != start_word) else None


print("3. Merging definitions, Zipf scores, lemma pointers, and homograph-safe NT2Lex levels...")
mini_dict = {}

for word, definition in base_defs.items():
    candidates = []
    if word in nt2_first:
        candidates.append(nt2_first[word])
    for target in lemma_links.get(word, []):
        if target in nt2_first:
            candidates.append(nt2_first[target])
        base_target = resolve_base(word, target)
        if base_target and base_target in nt2_first:
            candidates.append(nt2_first[base_target])
    c_val = min(candidates) if candidates else None
    mini_dict[word] = [definition, round(zipf_frequency(word, "nl"), 2), c_val]

linked_count = 0
for word, targets in lemma_links.items():
    if word in mini_dict:
        continue

    curr = next((b for t in targets if (b := resolve_base(word, t))), None)
    if curr:
        c_val = nt2_first[word] if (word in nt2_first and mini_dict[curr][2] is None) else None
        mini_dict[word] = ["=", curr, c_val]
        linked_count += 1

nt2_only_count = 0
for word, lvl in nt2_first.items():
    if word not in mini_dict:
        mini_dict[word] = [None, 0.0, lvl]
        nt2_only_count += 1


def is_valid_tuple(val):
    if not isinstance(val, list) or len(val) != 3:
        return False
    if val[0] == "=":
        target = val[1]
        return (
            isinstance(target, str)
            and target in mini_dict
            and isinstance(mini_dict[target][1], (int, float))
        )
    d, z, c = val
    return (
        (d is None or isinstance(d, str))
        and isinstance(z, (int, float))
        and (c is None or isinstance(c, int))
    )


assert all(is_valid_tuple(v) for v in mini_dict.values()), "Invalid tuple detected in dictionary!"

for check_word in ("meer", "was", "kan", "wil"):
    entry = mini_dict.get(check_word)
    c_val = entry[2] if entry and len(entry) == 3 else None
    lvl = NT2_LEVELS[c_val] if c_val is not None else "None"
    z_val = entry[1] if entry and len(entry) == 3 else None
    print(f"   Homograph check '{check_word}': level={lvl}, z={z_val}")

for check_word in ("kabinet", "regel", "kosten"):
    entry = mini_dict.get(check_word)
    d_val = entry[0] if entry and len(entry) == 3 else None
    print(f"   Multi-sense check '{check_word}': {d_val}")

print(
    f"4. Saving {len(mini_dict)} entries "
    f"({len(base_defs)} base + {linked_count} pointers + {nt2_only_count} NT2-only)..."
)
with open(OUTPUT_FILE, "w", encoding="utf-8") as f:
    json.dump(mini_dict, f, ensure_ascii=False, separators=(",", ":"))

print(f"Done! Saved directly to {OUTPUT_FILE}")