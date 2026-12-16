import json
import re
import sys
import numpy as np
import onnxruntime as ort

from nlp_features import (
    META_PATH,
    ONNX_PATH,
    ROOT_DIR,
    extract_features,
    load_dictionary,
)

HTML_PATH = ROOT_DIR / "web" / "index.html"
APP_JS_PATH = ROOT_DIR / "web" / "app.js"
CEFR_RE = re.compile(r"\b(A1|A2|B1|B2|C1|C2)\b", re.IGNORECASE)


def unescape_js_string(raw: str) -> str:
    return (
        raw.replace("\\n", "\n")
        .replace("\\r", "")
        .replace("\\t", "\t")
        .replace('\\"', '"')
        .replace("\\'", "'")
    )


def find_presets() -> list[dict]:
    btn_labels = {}
    if HTML_PATH.exists():
        html = HTML_PATH.read_text(encoding="utf-8")
        for key, inner in re.findall(
            r'<button[^>]*data-sample=["\']([^"\']+)["\'][^>]*>(.*?)</button>',
            html,
            re.S | re.I,
        ):
            btn_labels[key] = re.sub(r"<[^>]+>", "", inner).strip()

    presets = []
    if APP_JS_PATH.exists():
        js = APP_JS_PATH.read_text(encoding="utf-8")
        block_m = re.search(r"const\s+SAMPLE_TEXTS\s*=\s*\{(.*?)\};", js, re.S)
        if block_m:
            body = block_m.group(1)
            for m in re.finditer(
                r'(["\']?)([A-Za-z0-9_-]+)\1\s*:\s*((?:["\'`].*?["\'`]\s*\+?\s*)+)',
                body,
                re.S,
            ):
                key = m.group(2)
                parts = re.findall(r'(["\'`])(.*?)\1', m.group(3), re.S)
                full_text = re.sub(
                    r"\s+",
                    " ",
                    "".join(unescape_js_string(p[1]) for p in parts),
                ).strip()
                label = btn_labels.get(key, key.upper())
                expected_levels = [lvl.upper() for lvl in CEFR_RE.findall(label)] or [key.upper()]
                presets.append(
                    {
                        "key": key,
                        "label": label,
                        "expected": expected_levels,
                        "words": len(full_text.split()),
                        "text": full_text,
                    }
                )

    return presets


def main() -> None:
    dictionary = load_dictionary()
    meta = json.loads(META_PATH.read_text(encoding="utf-8"))
    labels = meta["labels"]
    thresholds = meta["thresholds"]
    session = ort.InferenceSession(str(ONNX_PATH), providers=["CPUExecutionProvider"])
    input_name = session.get_inputs()[0].name

    presets = find_presets()
    if not presets:
        print("No SAMPLE_TEXTS presets found in web/app.js.")
        sys.exit(1)

    print(f"Model v{meta['version']} | Cutpoints: {thresholds}\n")
    print(f"{'Button Label':25s} | {'Words':5s} | {'Expected':8s} | {'Pred':4s} | {'Raw':6s} | {'Margin':6s} | Status")
    print("-" * 85)

    has_mismatch = False
    for p in presets:
        feats = np.array([extract_features(p["text"], dictionary)], dtype=np.float32)
        raw = float(session.run(None, {input_name: feats})[0].ravel()[0])
        pred = labels[int(np.digitize([raw], thresholds)[0])]
        margin = min(abs(raw - t) for t in thresholds)
        exp_str = "/".join(p["expected"])

        if pred not in p["expected"]:
            status = "MISMATCH"
            has_mismatch = True
        elif margin <= 0.15:
            status = "BORDERLINE"
        else:
            status = "OK"

        print(
            f"{p['label'][:25]:25s} | {p['words']:5d} | {exp_str:8s} | {pred:4s} | "
            f"{raw:6.3f} | {margin:6.3f} | {status}"
        )

    if has_mismatch:
        sys.exit(1)


if __name__ == "__main__":
    main()
