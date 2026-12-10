import ast
import json
import re
from pathlib import Path
import numpy as np
import onnxruntime as ort

ROOT_DIR = Path(__file__).resolve().parent.parent
TRAIN_SCRIPT = ROOT_DIR / "scripts" / "train_model.py"
DICT_PATH = ROOT_DIR / "web" / "dictionary.json"
ONNX_PATH = ROOT_DIR / "web" / "leesniveau_model.onnx"
META_PATH = ROOT_DIR / "web" / "model_meta.json"
HTML_PATH = ROOT_DIR / "web" / "index.html"
APP_JS_PATH = ROOT_DIR / "web" / "app.js"

CEFR_RE = re.compile(r"\b(A1|A2|B1|B2|C1|C2)\b", re.IGNORECASE)


def load_feature_extractor():
    """Load extract_features() from train_model.py without running training."""
    with open(DICT_PATH, "r", encoding="utf-8") as f:
        dictionary = json.load(f)

    source = TRAIN_SCRIPT.read_text(encoding="utf-8")
    tree = ast.parse(source)
    safe_nodes = []
    for node in tree.body:
        if isinstance(node, (ast.Import, ast.ImportFrom, ast.FunctionDef)):
            safe_nodes.append(node)
            if isinstance(node, ast.FunctionDef) and node.name == "extract_features":
                break
        elif (
            isinstance(node, ast.Assign)
            and all(isinstance(t, ast.Name) and t.id.isupper() and len(t.id) > 1 for t in node.targets)
        ):
            safe_nodes.append(node)

    ns = {"dictionary": dictionary}
    exec(compile(ast.Module(body=safe_nodes, type_ignores=[]), str(TRAIN_SCRIPT), "exec"), ns)
    return ns["extract_features"]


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
    extract_features = load_feature_extractor()
    meta = json.loads(META_PATH.read_text(encoding="utf-8"))
    labels = meta["labels"]
    thresholds = meta["thresholds"]
    session = ort.InferenceSession(str(ONNX_PATH), providers=["CPUExecutionProvider"])
    input_name = session.get_inputs()[0].name

    presets = find_presets()
    if not presets:
        print("No SAMPLE_TEXTS presets found in web/app.js.")
        return

    print(f"Model v{meta['version']} | Cutpoints: {thresholds}\n")
    print(f"{'Button Label':25s} | {'Words':5s} | {'Expected':8s} | {'Pred':4s} | {'Raw':6s} | {'Margin':6s} | Status")
    print("-" * 85)

    for p in presets:
        feats = np.array([extract_features(p["text"])], dtype=np.float32)
        raw = float(session.run(None, {input_name: feats})[0].ravel()[0])
        pred = labels[int(np.digitize([raw], thresholds)[0])]
        margin = min(abs(raw - t) for t in thresholds)
        exp_str = "/".join(p["expected"])

        if pred not in p["expected"]:
            status = "MISMATCH"
        elif margin < 0.15:
            status = "BORDERLINE"
        else:
            status = "OK"

        print(
            f"{p['label'][:25]:25s} | {p['words']:5d} | {exp_str:8s} | {pred:4s} | "
            f"{raw:6.3f} | {margin:6.3f} | {status}"
        )


if __name__ == "__main__":
    main()