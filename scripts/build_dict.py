import csv
import json
import re
from pathlib import Path
from wordfreq import zipf_frequency

try:
    from enrich_dict_cefr import enrich_dictionary
    from learner_glosses import learner_definitions
    from build_context import build_context
except ImportError:
    from scripts.enrich_dict_cefr import enrich_dictionary
    from scripts.learner_glosses import learner_definitions
    from scripts.build_context import build_context

BASE_DIR = Path(__file__).resolve().parent.parent
WIKT_PATH = BASE_DIR / "data" / "kaikki.org-dictionary-Dutch.jsonl"
NT2_PATH = BASE_DIR / "data" / "NT2Lex-CGN-v01.tsv"
OUTPUT_FILE = BASE_DIR / "web" / "dictionary.json"
NT2_LEVELS = ["A1", "A2", "B1", "B2", "C1"]

# Preserve high-frequency senses that would otherwise be lost when an
# independent noun takes precedence over a verb inflection or abbreviation.
COMMON_SENSES = {
    "was": "was (zijn, to be)",
    "las": "read (past tense of lezen, to read)",
    "weet": "know (weten, to know)",
    "wil": "want (willen, to want)",
    "kan": "can (kunnen, to be able to)",
    "meer": "more",
    "stel": "put, suppose (stellen)",
    "staat": "stands (staan, to stand)",
    "leest": "reads (lezen, to read)",
    "koop": "buy (kopen, to buy)",
    "ok": "okay, all right",
}

MAX_GLOSSES = 3
MAX_DEF_CHARS = 115
POS_PRIORITY = {"noun": 0, "adj": 1, "adv": 2, "verb": 3}
CGN_TO_WIKT_POS = {
    "N": ("noun",),
    "ADJ": ("adj",),
    "BW": ("adv",),
    "WW": ("verb",),
    "VNW": ("pron", "det"),
    "VZ": ("prep",),
    "VG": ("conj",),
    "TW": ("num",),
    "LID": ("article", "det"),
    "TSW": ("intj",),
}
DEMOTED_SENSE_TAGS = {
    "archaic",
    "obsolete",
    "dated",
    "historical",
    "rare",
    "dialectal",
    "proscribed",
}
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


def split_gloss_clauses(cleaned: str) -> list[str]:
    if len(cleaned) > 55 and "; " in cleaned:
        parts = [p.strip().rstrip(".:;") for p in cleaned.split("; ") if p.strip()]
        valid = [p for p in parts if len(p) >= 2]
        if valid:
            return valid
    return [cleaned]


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
        prev_parts = {p.strip() for p in prev_norm.split(",")}
        if cand_norm in prev_parts:
            return True
    return False


def format_gloss_list(glosses: list[str]) -> str:
    chosen = []
    total_len = 0
    for g in glosses:
        if is_redundant_gloss(g, chosen):
            continue
        sep_len = 2 if chosen else 0
        if chosen and total_len + sep_len + len(g) > MAX_DEF_CHARS:
            continue
        if len(g) > MAX_DEF_CHARS:
            g = g[:MAX_DEF_CHARS].rsplit(" ", 1)[0][:MAX_DEF_CHARS - 1].rstrip(" ,.") + "…"
        chosen.append(g)
        total_len += sep_len + len(g)
        if len(chosen) >= MAX_GLOSSES:
            break
    return "; ".join(chosen)


def main() -> None:
    print("1. Pass 1: Reading NT2Lex-CGN-v01.tsv (CEFR levels + POS frequencies)...")
    nt2_freq: dict[str, list[float]] = {}
    nt2_pos_freq: dict[str, dict[str, float]] = {}

    with open(NT2_PATH, "r", encoding="utf-8") as f:
        reader = csv.DictReader(f, delimiter="\t")
        for row in reader:
            word = (row.get("word") or "").strip().lower()
            if not word or " " in word or "[" in word or not any(ch.isalpha() for ch in word):
                continue
            if word not in nt2_freq:
                nt2_freq[word] = [0.0] * 5

            row_total = 0.0
            for i, lvl in enumerate(NT2_LEVELS):
                fv = parse_num(row.get(f"F@{lvl}"))
                nt2_freq[word][i] += fv
                row_total += fv

            if row_total > 0:
                cgn_head = (row.get("tag") or "").split("(", 1)[0].strip().upper()
                wikt_poses = CGN_TO_WIKT_POS.get(cgn_head, ())
                if wikt_poses:
                    pos_bucket = nt2_pos_freq.setdefault(word, {})
                    for wp in wikt_poses:
                        pos_bucket[wp] = pos_bucket.get(wp, 0.0) + row_total

    nt2_first = {
        word: next(i for i, fv in enumerate(freqs) if fv > 0)
        for word, freqs in nt2_freq.items()
        if sum(freqs) > 0
    }
    print(f"   Extracted {len(nt2_first)} single-word NT2Lex lemmas.")

    print("2. Pass 2: Reading Wiktionary entries...")
    # Store (pos_str, is_demoted, sub_clause_idx, sense_idx, gloss_text)
    raw_defs: dict[str, list[tuple[str, int, int, int, str]]] = {}
    lemma_links: dict[str, list[str]] = {}
    ordinary_forms: dict[str, list[tuple[str, str]]] = {}

    with open(WIKT_PATH, "r", encoding="utf-8") as f:
        for line in f:
            data = json.loads(line)
            spelling = data.get("word", "").strip()
            word = spelling.lower()

            if not word or " " in word or word.startswith("-") or word.endswith("-"):
                continue
            if not any(ch.isalpha() for ch in word):
                continue

            pos_str = (data.get("pos") or "").strip().lower()
            pos_sense_count = sum(
                1 for item in raw_defs.get(word, []) if item[0] == pos_str and item[2] == 0
            )

            for sense in data.get("senses", []):
                form_of = sense.get("form_of") or sense.get("alt_of")
                glosses = sense.get("glosses", [])

                if form_of:
                    target = form_of[0].get("word", "").strip().lower()
                    if target and target != word and " " not in target:
                        if spelling == word and pos_str != "name":
                            readings = ordinary_forms.setdefault(word, [])
                            if (pos_str, target) not in readings:
                                readings.append((pos_str, target))
                        targets = lemma_links.setdefault(word, [])
                        if target not in targets:
                            targets.append(target)
                elif glosses and pos_sense_count < MAX_GLOSSES * 2:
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
                    tags = {t.lower() for t in (sense.get("tags") or []) if isinstance(t, str)}
                    is_demoted = 1 if (tags & DEMOTED_SENSE_TAGS) else 0

                    bucket = raw_defs.setdefault(word, [])
                    existing_texts = [g for _, _, _, _, g in bucket]
                    clauses = split_gloss_clauses(cleaned)
                    if not is_redundant_gloss(clauses[0], existing_texts):
                        for sub_idx, clause in enumerate(clauses):
                            if not is_redundant_gloss(clause, existing_texts):
                                bucket.append((pos_str, is_demoted, sub_idx, pos_sense_count, clause))
                                existing_texts.append(clause)
                        pos_sense_count += 1

    base_defs = {}
    primary_pos_by_word = {}
    for word, g_list in raw_defs.items():
        word_nt2_pos = nt2_pos_freq.get(word, {})
        has_nt2_pos = bool(word_nt2_pos)

        def sense_sort_key(item):
            pos_str, is_demoted, sub_idx, sense_idx, _ = item
            pos_freq = word_nt2_pos.get(pos_str, 0.0)
            nt2_unattested = 0 if (not has_nt2_pos or pos_freq > 0) else 1
            return (
                is_demoted,
                nt2_unattested,
                -pos_freq,
                POS_PRIORITY.get(pos_str, 4),
                sub_idx,
                sense_idx,
            )

        ordered = sorted(g_list, key=sense_sort_key)
        raw_defs[word] = ordered
        primary_pos_by_word[word] = ordered[0][0]
        formatted = format_gloss_list([g for _, _, _, _, g in ordered])
        if formatted:
            base_defs[word] = formatted

    print(f"   Found {len(base_defs)} base lemmas and {len(lemma_links)} words with inflection links.")

    def resolve_base(start_word, first_target):
        seen = {start_word}
        curr = first_target
        while curr not in base_defs and curr in lemma_links and curr not in seen:
            seen.add(curr)
            curr = lemma_links[curr][0]
        return curr if (curr in base_defs and curr != start_word) else None

    # Merge noun/adj base glosses into verb homographs (e.g., kosten = noun pl. of kost + verb)
    homograph_merged = 0
    for word, targets in lemma_links.items():
        if word not in base_defs or primary_pos_by_word.get(word) != "verb":
            continue
        extra_glosses = []
        for target in targets:
            base_t = target if target in base_defs else resolve_base(word, target)
            if base_t and primary_pos_by_word.get(base_t) in {"noun", "adj"}:
                primary_base_gloss = base_defs[base_t].split("; ")[0]
                if primary_base_gloss:
                    extra_glosses.append(primary_base_gloss)
        if extra_glosses:
            combined = extra_glosses + base_defs[word].split("; ")
            base_defs[word] = format_gloss_list(combined)
            homograph_merged += 1

    print(f"   Merged nominal/adjectival homograph glosses into {homograph_merged} verb lemmas.")

    print("3. Merging definitions, Zipf scores, lemma pointers, and homograph-safe NT2Lex levels...")
    for word, sense in COMMON_SENSES.items():
        glosses = base_defs.get(word, "").split("; ")
        base_defs[word] = format_gloss_list([sense, *filter(None, glosses)])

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
            c_val = nt2_first.get(word)
            mini_dict[word] = ["=", curr, c_val]
            linked_count += 1

    nt2_only_count = 0
    for word, lvl in nt2_first.items():
        if word not in mini_dict:
            mini_dict[word] = [None, 0.0, lvl]
            nt2_only_count += 1

    print("4. Applying derivational & compound NT2Lex CEFR enrichment...")
    direct_levels = {w: e[2] for w, e in mini_dict.items() if e[0] != "=" and e[2] is not None}
    upgraded, ptr_updated = enrich_dictionary(mini_dict, direct_levels)
    print(f"   Upgraded {upgraded} canonical lemmas and {ptr_updated} inflection pointers.")

    # Only replace English text. Changing a direct entry to an alias here
    # would silently change frequency, diversity and compound scoring.
    replacements = learner_definitions(raw_defs, ordinary_forms, base_defs, format_gloss_list)
    for word, gloss in replacements.items():
        if word in mini_dict and word not in COMMON_SENSES and mini_dict[word][0] != "=":
            mini_dict[word][0] = gloss
    print(f"   Selected {len(replacements)} learner readings for ambiguous entries.")

    def is_valid_tuple(val):
        if not isinstance(val, list) or len(val) != 3:
            return False
        if val[0] == "=":
            target = val[1]
            return (
                isinstance(target, str)
                and target in mini_dict
                and mini_dict[target][0] != "="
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

    for check_word in ("eerder", "kabinet", "regel", "kosten", "weerbaarheid", "beleidsmaker"):
        entry = mini_dict.get(check_word)
        d_val = entry[0] if entry and len(entry) == 3 else None
        c_val = entry[2] if entry and len(entry) == 3 else None
        lvl = NT2_LEVELS[c_val] if c_val is not None else "None"
        print(f"   Multi-sense/CEFR check '{check_word}': [{lvl}] {d_val}")

    print(
        f"5. Saving {len(mini_dict)} entries "
        f"({len(base_defs)} base + {linked_count} pointers + {nt2_only_count} NT2-only)..."
    )
    with open(OUTPUT_FILE, "w", encoding="utf-8") as f:
        json.dump(mini_dict, f, ensure_ascii=False, separators=(",", ":"))

    build_context(mini_dict)
    print(f"Done! Saved directly to {OUTPUT_FILE}")


if __name__ == "__main__":
    main()
