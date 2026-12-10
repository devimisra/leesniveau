import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
import pandas as pd

EXISTING_DATA_PATH = Path("../data/local_elg_cefr_nl.json")
EXTRA_OUT_PATH = Path("../data/extra_cefr_nl.json")
DICT_PATH = Path("../web/dictionary.json")

TARGET_COUNTS = {
    "A1": 60,
    "C1": 50,
    "C2": 60,
}

WORD_RE = re.compile(r"[A-Za-zÀ-ÖØ-öø-ÿ]+(?:['-][A-Za-zÀ-ÖØ-öø-ÿ]+)*")
SENT_RE = re.compile(r"[.!?]+(?:\s+|$)")
SENT_CHUNK_RE = re.compile(r"[^.!?]+[.!?]+")
XML_NOISE_RE = re.compile(
    r"\d{7,}|(?:\d{2,4}-\d{2}-\d{2,4}){2,}|<\w+|xmlns|bwb-id",
    re.IGNORECASE,
)
LEGAL_MARKERS_RE = re.compile(
    r"\b(?:krachtens|onverminderd|overeenkomstige toepassing|algemene maatregel van bestuur|"
    r"bevoegd gezag|in afwijking van|het bepaalde bij|bij of krachtens|verordening)\b",
    re.IGNORECASE,
)


def fetch_json(url: str, retries: int = 4) -> dict:
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "LeesNiveau-CorpusBuilder/1.5"},
    )
    for attempt in range(retries):
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as err:
            if attempt == retries - 1:
                raise
            retry_after = err.headers.get("Retry-After") if err.headers else None
            wait_s = (
                float(retry_after)
                if retry_after and retry_after.isdigit()
                else 3.0 * (attempt + 1)
            )
            time.sleep(wait_s)
        except Exception:
            if attempt == retries - 1:
                raise
            time.sleep(2.0 * (attempt + 1))
    return {}


def load_dataset_shard(dataset: str, max_rows: int = 8000) -> pd.DataFrame:
    encoded = urllib.parse.quote(dataset, safe="")
    meta = fetch_json(
        f"https://datasets-server.huggingface.co/parquet?dataset={encoded}"
    )
    files = meta.get("parquet_files", [])
    if not files:
        raise RuntimeError(f"No Parquet files listed for {dataset}")

    train_files = [f for f in files if f.get("split") == "train"] or files
    chosen = min(train_files, key=lambda f: f.get("size") or 10**12)
    return pd.read_parquet(chosen["url"]).head(max_rows)


def pick_text_column(df: pd.DataFrame, level: str) -> str:
    preferred_order = (
        ("result", "simplified", "text", "content", "article_text", "body")
        if level == "A1"
        else ("text", "content", "article_text", "body", "result", "simplified")
    )
    for col in preferred_order:
        if col in df.columns:
            return col

    best_col = None
    best_med_len = -1.0
    for col in df.columns:
        if pd.api.types.is_string_dtype(df[col]) or df[col].dtype == object:
            sample = df[col].dropna().astype(str).head(200)
            if len(sample) == 0:
                continue
            med_len = float(sample.str.len().median())
            if med_len > best_med_len:
                best_med_len = med_len
                best_col = col

    if not best_col:
        raise RuntimeError(f"Could not find text column in columns: {list(df.columns)}")
    return best_col


def extract_passages_from_doc(
    doc: str,
    merge_short_lines: bool = True,
    min_chars: int = 200,
    max_chars: int = 1450,
) -> list[str]:
    if not isinstance(doc, str) or len(doc.strip()) < min_chars:
        return []

    raw_lines = [b.strip() for b in re.split(r"\r?\n+", doc) if b.strip()]
    merged_blocks = []

    if merge_short_lines:
        short_buf = []
        short_len = 0

        def flush_short():
            nonlocal short_buf, short_len
            if short_buf:
                merged_blocks.append(" ".join(short_buf))
                short_buf = []
                short_len = 0

        for line in raw_lines:
            if XML_NOISE_RE.search(line) or "http" in line.lower() or "|" in line:
                flush_short()
                continue
            if short_len + len(line) < 750:
                short_buf.append(line)
                short_len += len(line) + 1
            else:
                flush_short()
                if len(line) <= max_chars:
                    merged_blocks.append(line)
                else:
                    short_buf.append(line)
                    short_len = len(line)
        flush_short()
    else:
        merged_blocks = [
            b for b in raw_lines if not XML_NOISE_RE.search(b) and "http" not in b.lower()
        ]

    passages = []
    for block in merged_blocks:
        if min_chars <= len(block) <= max_chars:
            passages.append(block)
        elif len(block) > max_chars:
            sents = [s.strip() for s in SENT_CHUNK_RE.findall(block) if len(s.strip()) >= 20]
            buf = []
            buf_len = 0
            for s in sents:
                buf.append(s)
                buf_len += len(s) + 1
                if buf_len >= 650:
                    cand = " ".join(buf)
                    if min_chars <= len(cand) <= max_chars and not XML_NOISE_RE.search(cand):
                        passages.append(cand)
                    buf = []
                    buf_len = 0

    return passages


def lookup_word(dictionary: dict, word: str):
    lower = word.lower().replace("’", "'")
    entry = dictionary.get(lower)
    if not entry:
        return None
    if isinstance(entry, list):
        if entry[0] == "=":
            base = dictionary.get(entry[1])
            c = base[2] if isinstance(base, list) and base[2] is not None else entry[2]
            z = base[1] if isinstance(base, list) and base[1] is not None else 0.0
            return (z or 0.0, c)
        return (entry[1] or 0.0, entry[2])
    return (entry.get("z", 0.0), entry.get("c"))


def measure_passage(text: str, dictionary: dict) -> dict | None:
    cleaned = re.sub(r"\s+", " ", text).strip()
    if (
        not cleaned
        or "http" in cleaned.lower()
        or "|" in cleaned
        or XML_NOISE_RE.search(cleaned)
    ):
        return None

    sents = [s.strip() for s in SENT_RE.split(cleaned) if WORD_RE.findall(s)]
    words = WORD_RE.findall(cleaned)
    num_words = len(words)
    num_sents = len(sents)
    if num_words < 45 or num_sents < 2:
        return None

    avg_sent_len = num_words / num_sents
    long_word_ratio = sum(1 for w in words if len(w) >= 10) / num_words

    nt2_vals = []
    b2_plus = 0
    oov = 0
    for idx, w in enumerate(words):
        hit = lookup_word(dictionary, w)
        if hit is None:
            if idx > 0 and w[0].isupper():
                continue
            oov += 1
        else:
            _, c = hit
            if c is not None:
                nt2_vals.append(c)
                if c >= 3:
                    b2_plus += 1

    if len(nt2_vals) < max(10, int(0.45 * num_words)):
        return None

    return {
        "text": cleaned,
        "num_words": num_words,
        "num_sents": num_sents,
        "avg_sent_len": avg_sent_len,
        "long_word_ratio": long_word_ratio,
        "nt2_mean": sum(nt2_vals) / len(nt2_vals),
        "b2_plus_ratio": b2_plus / num_words,
        "oov_ratio": oov / num_words,
    }


def collect_level(
    level: str,
    dataset: str,
    dictionary: dict,
    seen_texts: set[str],
    seen_prefixes: set[str],
    target_n: int,
    max_scan_rows: int = 8000,
) -> list[dict]:
    df = load_dataset_shard(dataset, max_rows=max_scan_rows)
    text_col = pick_text_column(df, level)
    print(f"   Using column '{text_col}' ({len(df)} rows loaded)...")
    collected = []

    for doc in df[text_col].dropna().astype(str):
        for para in extract_passages_from_doc(doc, merge_short_lines=(level != "A1")):
            stats = measure_passage(para, dictionary)
            if not stats:
                continue

            txt = stats["text"]
            norm = txt.lower()
            prefix = norm[:65]
            if norm in seen_texts or prefix in seen_prefixes:
                continue

            if level == "A1":
                ok = (
                    45 <= stats["num_words"] <= 135
                    and stats["num_sents"] >= 4
                    and stats["avg_sent_len"] <= 10.0
                    and stats["long_word_ratio"] <= 0.08
                    and stats["nt2_mean"] <= 0.55
                    and stats["b2_plus_ratio"] == 0.0
                    and stats["oov_ratio"] <= 0.05
                )
            elif level == "C1":
                ok = (
                    65 <= stats["num_words"] <= 240
                    and stats["num_sents"] >= 2
                    and 15.0 <= stats["avg_sent_len"] <= 42.0
                    and stats["long_word_ratio"] >= 0.13
                    and stats["nt2_mean"] >= 0.75
                    and stats["b2_plus_ratio"] >= 0.04
                    and not re.match(r"^(?:Artikel|§)\b", txt, re.IGNORECASE)
                )
            elif level == "C2":
                ok = (
                    85 <= stats["num_words"] <= 235
                    and stats["num_sents"] >= 2
                    and stats["avg_sent_len"] >= 19.0
                    and stats["long_word_ratio"] >= 0.15
                    and bool(LEGAL_MARKERS_RE.search(txt))
                )
            else:
                ok = False

            if not ok:
                continue

            seen_texts.add(norm)
            seen_prefixes.add(prefix)
            collected.append(
                {
                    "text": txt,
                    "cefr_level": level,
                    "category": "reference",
                    "source": dataset,
                }
            )
            if len(collected) >= target_n:
                return collected

    return collected


def main() -> None:
    print("1. Loading dictionary and existing training texts for deduplication...")
    with open(DICT_PATH, "r", encoding="utf-8") as f:
        dictionary = json.load(f)

    existing_df = pd.read_json(EXISTING_DATA_PATH)
    seen_texts = set(existing_df["text"].dropna().str.strip().str.lower())
    seen_prefixes = {t[:65] for t in seen_texts if len(t) >= 40}

    # Preserve already-collected tail passages in extra_cefr_nl.json
    preserved = []
    if EXTRA_OUT_PATH.exists():
        prev_extra = json.loads(EXTRA_OUT_PATH.read_text(encoding="utf-8"))
        for row in prev_extra:
            lvl = row.get("cefr_level")
            txt = str(row.get("text", "")).strip()
            norm = txt.lower()
            if lvl in TARGET_COUNTS and txt and norm not in seen_texts:
                if sum(1 for r in preserved if r["cefr_level"] == lvl) < TARGET_COUNTS[lvl]:
                    preserved.append(row)
                    seen_texts.add(norm)
                    if len(norm) >= 40:
                        seen_prefixes.add(norm[:65])

    print(
        f"   Loaded {len(seen_texts)} unique texts "
        f"(including {len(preserved)} preserved rows in {EXTRA_OUT_PATH.name})."
    )

    sources = [
        ("A1", "UWV/Leesplank_NL_wikipedia_simplifications", 4000),
        ("C1", "vGassen/Dutch-European-Parliament-Adopted-Texts", 8000),
        ("C2", "vGassen/Dutch-Basisbestandwetten-Legislation-Laws-XML-Clean", 8000),
    ]

    all_new = list(preserved)
    for level, dataset, scan_limit in sources:
        have_n = sum(1 for r in all_new if r["cefr_level"] == level)
        needed_n = TARGET_COUNTS[level] - have_n
        if needed_n <= 0:
            print(f"2. Skipping {level}: already have {have_n} / {TARGET_COUNTS[level]} passages.")
            continue

        print(f"2. Fetching {needed_n} verified {level} texts from {dataset}...")
        rows = collect_level(
            level=level,
            dataset=dataset,
            dictionary=dictionary,
            seen_texts=seen_texts,
            seen_prefixes=seen_prefixes,
            target_n=needed_n,
            max_scan_rows=scan_limit,
        )
        print(f"   Collected {len(rows)} / {needed_n} new {level} passages (total {have_n + len(rows)}).")
        if rows:
            print(f"   Sample {level}: {rows[0]['text'][:115]}...")
        all_new.extend(rows)

        with open(EXTRA_OUT_PATH, "w", encoding="utf-8") as f:
            json.dump(all_new, f, ensure_ascii=False, indent=2)

    print(f"\nSaved {len(all_new)} total tail-class texts -> {EXTRA_OUT_PATH}")


if __name__ == "__main__":
    main()