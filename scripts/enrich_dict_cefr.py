import json
from pathlib import Path

DICT_PATH = Path(__file__).resolve().parent.parent / "web" / "dictionary.json"
NT2_LEVELS = ["A1", "A2", "B1", "B2", "C1"]

DERIV_SUFFIXES = (
    ("heden", ("heid",), 0),             # plural -heden -> -heid (same CEFR level)
    ("heid", ("", "e"), 1),              # weerbaar (B2) -> weerbaarheid (C1)
    ("iteit", ("", "eel", "isch"), 1),   # stabiel -> stabiliteit (+1)
    ("ing", ("en", "eren"), 1),          # heroverwegen -> heroverweging (+1)
    ("lijk", ("", "e", "en"), 1),        # vriend -> vriendelijk (+1)
    ("baar", ("", "en"), 1),             # dragen -> draagbaar (+1)
    ("zaam", ("", "en"), 1),             # werken -> werkzaam (+1)
    ("loos", ("", "e", "en"), 1),        # werk -> werkloos (+1)
    ("schap", ("", "e", "en"), 1),       # vriend -> vriendschap (+1)
    ("isch", ("", "e", "ie"), 1),        # economie -> economisch (+1)
    ("eel", ("", "e"), 1),               # fundament -> fundamenteel (+1)
    ("lang", ("", "e", "en"), 1),        # jaar -> jarenlang (+1)
)

DERIV_PREFIXES = (
    ("her", 4, 1),
    ("wan", 4, 1),
    ("mis", 4, 1),
    ("geo", 4, 1),
    ("bio", 4, 1),
    ("eco", 4, 1),
    ("anti", 4, 1),
    ("sub", 4, 1),
    ("inter", 4, 1),
    ("on", 5, 1),
)


def infer_cefr(word: str, nt2_map: dict[str, int]) -> tuple[int | None, str]:
    if word in nt2_map:
        return nt2_map[word], "direct"
    if len(word) < 6 or not word.isalpha():
        return None, ""

    # 1. Latinate -ialang -> -ium (decennialang -> decennium)
    if word.endswith("ialang") and len(word) >= 9:
        cand = word[:-6] + "ium"
        if cand in nt2_map:
            return min(4, nt2_map[cand] + 1), f"stem:{cand}"

    # 2. Derivational prefixes (geopolitiek -> geo + politiek)
    for pref, min_stem, step in DERIV_PREFIXES:
        if word.startswith(pref) and len(word) - len(pref) >= min_stem:
            stem = word[len(pref):]
            if stem in nt2_map:
                return min(4, nt2_map[stem] + step), f"prefix:{pref}+{stem}"

    # 3. Derivational suffixes (weerbaarheid -> weerbaar + heid)
    for suf, endings, step in DERIV_SUFFIXES:
        if word.endswith(suf) and len(word) - len(suf) >= 4:
            base = word[:-len(suf)]
            cands = [base + end for end in endings]
            if len(base) >= 4 and base[-1] == base[-2]:
                cands.append(base[:-1] + "en")
            if base.endswith("v"):
                cands.append(base[:-1] + "f")
            elif base.endswith("z"):
                cands.append(base[:-1] + "s")
            for cand in cands:
                if cand in nt2_map:
                    return min(4, nt2_map[cand] + step), f"suffix:{cand}+{suf}"

    # 4. Binary compounds whose constituents are both in NT2Lex (beleidsmaker -> beleid + s + maker)
    best = None
    for i in range(4, len(word) - 3):
        left = word[:i]
        if left not in nt2_map:
            continue
        for lnk in ("", "s", "e", "en"):
            if lnk and not word.startswith(lnk, i):
                continue
            right = word[i + len(lnk):]
            if len(right) < 4 or right not in nt2_map:
                continue
            inferred = min(4, max(nt2_map[left], nt2_map[right]) + 1)
            score = (len(left) + len(right)) - (0.5 if lnk else 0.0)
            if best is None or score > best[0]:
                best = (score, inferred, f"compound:{left}+{lnk}+{right}")

    if best is not None:
        return best[1], best[2]

    return None, ""


def main():
    print(f"Loading {DICT_PATH}...")
    with open(DICT_PATH, "r", encoding="utf-8") as f:
        dictionary = json.load(f)

    # Snapshot direct NT2Lex grades so inference does not chain across inferred entries
    nt2_map = {
        word: entry[2]
        for word, entry in dictionary.items()
        if isinstance(entry, list) and entry[0] != "=" and entry[2] is not None
    }

    upgraded = 0
    for word in sorted(dictionary.keys()):
        entry = dictionary[word]
        if not isinstance(entry, list) or entry[0] == "=" or entry[2] is not None:
            continue
        # Only infer levels for entries that have a Wiktionary gloss
        if not entry[0]:
            continue
        inferred_c, _ = infer_cefr(word, nt2_map)
        if inferred_c is not None:
            entry[2] = inferred_c
            upgraded += 1

    # Sync inflection pointers ["=", base_word, ptr_c] whose base lemma gained a CEFR level
    ptr_updated = 0
    for word, entry in dictionary.items():
        if isinstance(entry, list) and entry[0] == "=":
            base = dictionary.get(entry[1])
            if isinstance(base, list) and base[0] != "=" and base[2] is not None and entry[2] is None:
                entry[2] = base[2]
                ptr_updated += 1

    with open(DICT_PATH, "w", encoding="utf-8") as f:
        json.dump(dictionary, f, ensure_ascii=False, separators=(",", ":"))

    print(f"Upgraded {upgraded} canonical lemmas and {ptr_updated} inflection pointers.")
    for probe in ("weerbaarheid", "beleidsmaker", "geopolitiek", "decennialang", "fundamenteel"):
        ent = dictionary.get(probe)
        lbl = NT2_LEVELS[ent[2]] if ent and ent[2] is not None else "None"
        print(f"  {probe:15s} -> {lbl:4s} | {ent}")


if __name__ == "__main__":
    main()
