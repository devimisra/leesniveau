import json
from hashlib import sha256

import fsspec
import pyarrow.parquet as pq
import re
import time
import urllib.error
import urllib.parse
import urllib.request
import pandas as pd

from nlp_features import (
    DATA_PATH as EXISTING_DATA_PATH,
    EXTRA_DATA_PATH as EXTRA_OUT_PATH,
    WORD_RE,
    _lookup_exact,
    load_dictionary,
)

TARGET_COUNTS = {
    "A1": 60,
    "C1": 50,
    "C2": 60,
}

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


def iter_documents(dataset: str, level: str, max_rows: int):
    encoded = urllib.parse.quote(dataset, safe="")
    meta = fetch_json(
        f"https://datasets-server.huggingface.co/parquet?dataset={encoded}"
    )
    files = meta.get("parquet_files", [])
    if not files:
        raise RuntimeError(f"No Parquet files listed for {dataset}")

    train_files = [f for f in files if f.get("split") == "train"] or files
    chosen = min(train_files, key=lambda f: f.get("size") or 10**12)
    # Use range reads for remote Parquet. Stop as soon as the quota is met.
    with fsspec.open(chosen["url"], "rb") as stream:
        shard = pq.ParquetFile(stream)
        first = next(shard.iter_batches(batch_size=min(200, max_rows)), None)
        if first is None:
            return
        column = pick_text_column(first.to_pandas(), level)
        count = 0
        for batch in shard.iter_batches(batch_size=min(256, max_rows), columns=[column]):
            for doc in batch.column(0).to_pylist():
                if count >= max_rows:
                    return
                count += 1
                if isinstance(doc, str) and doc.strip():
                    yield doc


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

            if buf:
                cand = " ".join(buf)
                if min_chars <= len(cand) <= max_chars and not XML_NOISE_RE.search(cand):
                    passages.append(cand)

    return passages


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
        hit = _lookup_exact(w.lower().replace("’", "'"), dictionary)
        if hit is None:
            if idx > 0 and w[0].isupper():
                continue
            oov += 1
        else:
            _, _, _, c = hit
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
    collected = []
    for doc in iter_documents(dataset, level, max_scan_rows):
        document_id = sha256(doc.encode()).hexdigest()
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
                    "category": "rule",
                    "document_id": document_id,
                    "source": dataset,
                }
            )
            if len(collected) >= target_n:
                return collected

    return collected


def main() -> None:
    print("1. Loading dictionary and existing training texts for deduplication...")
    dictionary = load_dictionary()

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
                    preserved.append({**row, "category": "rule"})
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

        print(f"2. Fetching {needed_n} rule-labeled {level} texts from {dataset}...")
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

    if any(sum(row["cefr_level"] == k for row in all_new) != n for k, n in TARGET_COUNTS.items()):
        raise RuntimeError("Not enough passages. The existing corpus was left unchanged.")
    temporary = EXTRA_OUT_PATH.with_suffix(".json.tmp")
    temporary.write_text(json.dumps(all_new, ensure_ascii=False, indent=2), encoding="utf-8")
    temporary.replace(EXTRA_OUT_PATH)

    print(f"\nSaved {len(all_new)} total tail-class texts -> {EXTRA_OUT_PATH}")


if __name__ == "__main__":
    main()
