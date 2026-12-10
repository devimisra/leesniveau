import json
import math
import re
import warnings
from pathlib import Path
import numpy as np
import pandas as pd
import xgboost as xgb
import onnxmltools
from onnxmltools.convert.common.data_types import FloatTensorType
from scipy.optimize import minimize
from sklearn.metrics import cohen_kappa_score, mean_absolute_error, recall_score
from sklearn.model_selection import StratifiedKFold

warnings.filterwarnings("ignore")

DATA_PATH = "../data/local_elg_cefr_nl.json"
EXTRA_DATA_PATH = "../data/extra_cefr_nl.json"
DICT_PATH = "../web/dictionary.json"
ONNX_OUT = "../web/leesniveau_model.onnx"
META_OUT = "../web/model_meta.json"

MODEL_VERSION = "1.6.4"
CEFR_ORDER = ["A1", "A2", "B1", "B2", "C1", "C2"]
NT2_LEVELS = ["A1", "A2", "B1", "B2", "C1"]
CEFR_MAP = {lvl: i for i, lvl in enumerate(CEFR_ORDER)}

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
CLAUSE_SPLIT_RE = re.compile(
    r"[,;:()–—]+|\b(?:en|maar|want|of|dus|omdat|dat|toen|terwijl|hoewel|"
    r"indien|zodat|waardoor|waarbij|als|wanneer|omtrent)\b",
    re.IGNORECASE,
)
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


def is_verb_infinitive(lemma: str) -> bool:
    return bool(VERB_INF_RE.search(lemma)) and len(lemma) >= 5


def is_capitalized(word: str) -> bool:
    return bool(word) and word[0] != word[0].lower() and word[0] == word[0].upper()


print("1. Loading unified dictionary.json and dataset...")
with open(DICT_PATH, "r", encoding="utf-8") as f:
    dictionary = json.load(f)

df = pd.read_json(DATA_PATH)
if "category" in df.columns:
    df = df[df["category"] == "reference"]

if Path(EXTRA_DATA_PATH).exists():
    extra_df = pd.read_json(EXTRA_DATA_PATH)
    if "category" in extra_df.columns:
        extra_df = extra_df[extra_df["category"] == "reference"]
    print(f"   Merging {len(extra_df)} rows from {EXTRA_DATA_PATH}...")
    df = pd.concat([df, extra_df], ignore_index=True)

df = df.dropna(subset=["cefr_level", "text"]).copy()
df["text"] = df["text"].str.strip()
df["cefr_level"] = df["cefr_level"].str.replace("+", "", regex=False)
df["target"] = df["cefr_level"].map(CEFR_MAP)
df = df.dropna(subset=["target"]).copy()
df["target"] = df["target"].astype(int)

# Collapse duplicate passages and drop contradictory multi-band labels (spread >= 2)
before_n = len(df)
grouped = df.groupby("text", as_index=False).agg(
    target_median=("target", "median"),
    target_spread=("target", lambda s: int(s.max() - s.min())),
)
df = grouped[grouped["target_spread"] <= 1].copy()
df["target"] = df["target_median"].round().astype(int)
df["cefr_level"] = df["target"].map(lambda i: CEFR_ORDER[i])
df = df.reset_index(drop=True)
y = df["target"].values
counts_str = ", ".join(f"{lvl}:{int((y == i).sum())}" for i, lvl in enumerate(CEFR_ORDER))
print(
    f"   Deduplicated corpus: {before_n} -> {len(df)} unique texts "
    f"(dropped {len(grouped) - len(df)} conflicting duplicates)"
)
print(f"   Class counts: {counts_str}")


def _lookup_exact(lower):
    entry = dictionary.get(lower)
    if not entry:
        return None
    if isinstance(entry, list):
        if entry[0] == "=":
            base_word = entry[1]
            ptr_c = entry[2]
            base = dictionary.get(base_word)
            if not base or not isinstance(base, list):
                return (lower, None, 0.0, ptr_c)
            c = base[2] if base[2] is not None else ptr_c
            return (base_word, base[0], base[1] if base[1] is not None else 0.0, c)
        return (lower, entry[0], entry[1] if entry[1] is not None else 0.0, entry[2])
    if "l" in entry:
        base_word = entry["l"]
        base = dictionary.get(base_word)
        if not base:
            return (lower, None, 0.0, entry.get("c"))
        c = base["c"] if "c" in base else entry.get("c")
        return (base_word, base.get("d"), base.get("z", 0.0), c)
    return (lower, entry.get("d"), entry.get("z", 0.0), entry.get("c"))


def resolve_entry(word):
    lower = word.lower().replace("’", "'")
    hit = _lookup_exact(lower)
    if hit:
        return hit
    if lower.endswith("'s") and len(lower) > 3:
        hit = _lookup_exact(lower[:-2])
        if hit:
            return hit
    if "-" in lower:
        hit = _lookup_exact(lower.replace("-", ""))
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


def resolve_inflected_ui(raw_word: str):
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
        hit = resolve_entry(cand)
        if hit and hit[1]:
            return hit
    return None


def _resolve_compound_right(raw_part: str):
    direct = resolve_entry(raw_part)
    if direct and direct[1]:
        return direct
    inflected = resolve_inflected_ui(raw_part)
    if inflected and inflected[1]:
        return inflected
    return None


def split_compound(raw_word: str):
    if len(raw_word) < 6 or re.fullmatch(r"[A-Z0-9]+", raw_word):
        return None

    lower = raw_word.lower()
    for pref, gloss in (("her", "re-"), ("wan", "mis- / bad"), ("mis", "mis- / wrong")):
        if lower.startswith(pref) and len(lower) - len(pref) >= 4:
            stem = _resolve_compound_right(lower[len(pref):])
            if stem and stem[1] and stem[2] >= 2.5:
                return (lower, f"{pref}- ({gloss}) + {stem[0]} ({stem[1]})", stem[2])

    linkers = ("", "s", "e", "en")
    best = None
    best_score = -1.0

    for i in range(3, len(lower) - 2):
        left_res = resolve_entry(lower[:i])
        if not left_res or not left_res[1] or left_res[2] < 2.5:
            continue

        for linker in linkers:
            if linker and not lower.startswith(linker, i):
                continue
            right_raw = lower[i + len(linker):]
            if len(right_raw) < 3:
                continue

            right_res = _resolve_compound_right(right_raw)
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


def find_separable_matches(clause_words):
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

        verb_resolved = resolve_entry(raw_verb)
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
            comp_hit = _lookup_exact(candidate)
            if comp_hit and (bool(comp_hit[1]) or comp_hit[3] is not None):
                merged_len = len(raw_verb) + len(clause_words[last_idx])
                matches[i] = (comp_hit, merged_len, "verb")
                matches[last_idx] = (comp_hit, merged_len, "particle")
                return matches

    return matches


def split_sentence_clauses(sentence_str):
    return [words for c in CLAUSE_SPLIT_RE.split(sentence_str) if (words := WORD_RE.findall(c))]


def split_sentences(text):
    cleaned = text.strip().replace("’", "'")
    cleaned = ABBREV_RE.sub(lambda m: m.group(0).replace(".", "·"), cleaned)
    raw_sentences = [s.strip() for s in SENT_SPLIT_RE.split(cleaned) if s.strip()]
    return [clauses for s in raw_sentences if (clauses := split_sentence_clauses(s))]


def extract_features(text):
    sent_clause_lists = split_sentences(text)
    sent_lengths = []
    merged_tokens = []

    for clauses in sent_clause_lists:
        sent_word_count = 0
        tok_idx_in_sent = 0
        for clause_words in clauses:
            sep_matches = find_separable_matches(clause_words)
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
                    resolved = resolve_entry(w)
                    comp = None
                    if not resolved or (not resolved[1] and resolved[2] <= 0):
                        comp = split_compound(w)
                    merged_tokens.append((len(w), w, resolved, comp, tok_idx_in_sent))
                    tok_idx_in_sent += 1
        if sent_word_count > 0:
            sent_lengths.append(sent_word_count)

    num_words = len(merged_tokens)
    num_sents = len(sent_lengths)
    if num_words == 0 or num_sents == 0:
        return [0.0] * len(FEATURES)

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

    return [
        avg_sent_len, max_sent_len, std_sent_len,
        avg_word_len, long_word_ratio, maas_a2,
        p10_zipf, rare_word_ratio,
        nt2_mean_first, rare_nt2_oov / num_words, common_nt2_oov / num_words,
    ]


def apply_thresholds(scores, thresholds):
    return np.digitize(scores, thresholds)


def fit_thresholds(y_true, raw_scores):
    init = [0.5, 1.5, 2.5, 3.5, 4.5]

    def loss(t):
        if any(t[i] >= t[i + 1] for i in range(len(t) - 1)):
            return 1.0
        preds = apply_thresholds(raw_scores, t)
        qwk = cohen_kappa_score(y_true, preds, weights="quadratic")
        macro_rec = recall_score(y_true, preds, average="macro", zero_division=0)
        return -(0.75 * qwk + 0.25 * macro_rec)

    res = minimize(loss, init, method="Nelder-Mead", options={"maxiter": 1000})
    return [round(float(x), 4) for x in res.x]


def compute_sample_weights(y_arr: np.ndarray, power: float = 0.5) -> np.ndarray:
    """Smoothed inverse-frequency sample weights normalized to mean 1.0."""
    if power <= 0.0:
        return np.ones(len(y_arr), dtype=np.float32)
    classes, counts = np.unique(y_arr, return_counts=True)
    n_samples = len(y_arr)
    n_classes = len(classes)
    class_weights = {
        int(c): (n_samples / (n_classes * cnt)) ** power
        for c, cnt in zip(classes, counts)
    }
    weights = np.array([class_weights[int(lbl)] for lbl in y_arr], dtype=np.float32)
    return weights / weights.mean()


def build_model():
    return xgb.XGBRegressor(
        objective="reg:squarederror",
        n_estimators=200,
        learning_rate=0.04,
        max_depth=4,
        min_child_weight=5,
        subsample=0.8,
        colsample_bytree=0.8,
        random_state=42,
    )


print(f"2. Extracting 11 JS-parity features (v{MODEL_VERSION}) for {len(df)} texts...")
X = np.array([extract_features(t) for t in df["text"]], dtype=np.float32)

print("3. Benchmarking sample-weight powers & thresholds (5-fold CV)...")
skf = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
naive_thresholds = [0.5, 1.5, 2.5, 3.5, 4.5]

best_run = None
for power in [0.0, 0.50, 0.75, 1.00]:
    oof_raw = np.zeros(len(y), dtype=float)
    oof_tuned = np.zeros(len(y), dtype=int)

    for tr_idx, va_idx in skf.split(X, y):
        sw_tr = compute_sample_weights(y[tr_idx], power=power)
        m = build_model()
        m.fit(X[tr_idx], y[tr_idx], sample_weight=sw_tr)

        tr_scores = m.predict(X[tr_idx])
        va_scores = m.predict(X[va_idx])
        oof_raw[va_idx] = va_scores

        fold_t = fit_thresholds(y[tr_idx], tr_scores)
        oof_tuned[va_idx] = apply_thresholds(va_scores, fold_t)

    oof_naive = apply_thresholds(oof_raw, naive_thresholds)
    for mode_name, preds in [("Naive", oof_naive), ("Tuned", oof_tuned)]:
        diffs = np.abs(y - preds)
        exact = float(np.mean(diffs == 0))
        adj1 = float(np.mean(diffs <= 1))
        off2 = float(np.mean(diffs >= 2))
        mae = float(mean_absolute_error(y, preds))
        qwk = float(cohen_kappa_score(y, preds, weights="quadratic"))
        per_rec = recall_score(y, preds, average=None, zero_division=0)
        macro_rec = float(np.mean(per_rec))
        tail_str = "/".join(f"{per_rec[i]:.0%}" for i in (0, 4, 5))

        print(
            f"   p={power:.2f} [{mode_name:5s}] | Exact:{exact:5.1%} | Adj±1:{adj1:5.1%} | "
            f"Off≥2:{off2:4.1%} | MAE:{mae:.3f} | QWK:{qwk:.3f} | "
            f"MacroRec:{macro_rec:5.1%} | A1/C1/C2:{tail_str}"
        )

        # Selection score balances overall QWK with tail-class Macro Recall
        combo_score = 0.75 * qwk + 0.25 * macro_rec
        if best_run is None or combo_score > best_run["combo_score"]:
            best_run = {
                "power": power,
                "mode": mode_name,
                "oof_raw": oof_raw,
                "qwk": qwk,
                "macro_rec": macro_rec,
                "combo_score": combo_score,
            }

best_power = best_run["power"]
if best_run["mode"] == "Tuned":
    final_thresholds = fit_thresholds(y, best_run["oof_raw"])
else:
    final_thresholds = naive_thresholds

print(
    f"   -> Selected power={best_power:.2f} ({best_run['mode']}) | "
    f"QWK={best_run['qwk']:.3f}, MacroRec={best_run['macro_rec']:.1%}, "
    f"thresholds={final_thresholds}"
)

print("4. Training final 11-feature (200-tree) model & exporting ONNX...")
sw_full = compute_sample_weights(y, power=best_power)
final_model = build_model()
final_model.fit(X, y, sample_weight=sw_full)

initial_type = [("float_input", FloatTensorType([None, X.shape[1]]))]
onnx_model = onnxmltools.convert_xgboost(final_model, initial_types=initial_type)
with open(ONNX_OUT, "wb") as f:
    f.write(onnx_model.SerializeToString())

feature_profiles = {}
for idx, label in enumerate(CEFR_ORDER):
    cls_rows = X[y == idx]
    if len(cls_rows) == 0:
        continue
    p25, p50, p75 = np.percentile(cls_rows, [25, 50, 75], axis=0)
    feature_profiles[label] = {
        fname: [round(float(p25[j]), 3), round(float(p50[j]), 3), round(float(p75[j]), 3)]
        for j, fname in enumerate(FEATURES)
    }

importances = final_model.feature_importances_
feature_importance = {
    fname: round(float(importances[j]), 4)
    for j, fname in enumerate(FEATURES)
}

meta = {
    "version": MODEL_VERSION,
    "model_type": "regressor",
    "features": FEATURES,
    "labels": CEFR_ORDER,
    "nt2_levels": NT2_LEVELS,
    "thresholds": final_thresholds,
    "rare_zipf_threshold": RARE_ZIPF_THRESHOLD,
    "feature_profiles": feature_profiles,
    "feature_importance": feature_importance,
}

with open(META_OUT, "w", encoding="utf-8") as f:
    json.dump(meta, f, indent=2)

print(f"   Exported {ONNX_OUT} and {META_OUT}")

sample_text = (
    "Het NOS Journaal in Makkelijke Taal heeft minder onderwerpen dan de andere journaals. "
    "De presentator geeft meer uitleg en er worden geen moeilijke woorden gebruikt. "
    "Ook het tempo en het gebruik van beeld is rustiger. "
    "Kijkers van het eerdere weekjournaal (NOS Nieuws van de Week) vinden dat prettig, zo blijkt uit hun reacties."
)
sample_feats = np.array([extract_features(sample_text)], dtype=np.float32)
raw_score = float(final_model.predict(sample_feats)[0])
pred_label = CEFR_ORDER[int(apply_thresholds([raw_score], final_thresholds)[0])]

print("\n5. Python Parity Check (NOS Journaal snippet):")
for fname, val in zip(FEATURES, sample_feats[0]):
    print(f"   {fname:20s}: {val:.4f}")
print(f"   Raw Score           : {raw_score:.4f} -> {pred_label}")