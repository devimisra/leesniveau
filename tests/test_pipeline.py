import ast
import json
from pathlib import Path
import numpy as np
import onnxruntime as ort

ROOT = Path(__file__).resolve().parent.parent
WEB_DIR = ROOT / "web"
SCRIPTS_DIR = ROOT / "scripts"


def load_assets():
    dictionary = json.loads((WEB_DIR / "dictionary.json").read_text(encoding="utf-8"))
    meta = json.loads((WEB_DIR / "model_meta.json").read_text(encoding="utf-8"))
    sess = ort.InferenceSession(str(WEB_DIR / "leesniveau_model.onnx"))
    return dictionary, meta, sess


def load_train_ns(dictionary: dict):
    train_path = SCRIPTS_DIR / "train_model.py"
    source = train_path.read_text(encoding="utf-8")
    tree = ast.parse(source, filename=str(train_path))
    safe_nodes = []
    for node in tree.body:
        if isinstance(node, ast.FunctionDef):
            safe_nodes.append(node)
        elif isinstance(node, ast.Assign):
            if all(isinstance(t, ast.Name) and t.id.isupper() and t.id != "X" for t in node.targets):
                safe_nodes.append(node)
    safe_mod = ast.Module(body=safe_nodes, type_ignores=[])
    ns = {
        "json": json,
        "math": __import__("math"),
        "re": __import__("re"),
        "np": np,
        "dictionary": dictionary,
    }
    exec(compile(safe_mod, str(train_path), "exec"), ns)
    ns["dictionary"] = dictionary
    return ns


def test_dictionary_invariants():
    dictionary, _, _ = load_assets()
    assert len(dictionary) > 120_000
    for word, entry in dictionary.items():
        assert isinstance(entry, list) and len(entry) == 3, f"Invalid tuple shape for {word}: {entry}"
        if entry[0] == "=":
            target_word = entry[1]
            target = dictionary.get(target_word)
            assert (
                isinstance(target, list)
                and len(target) == 3
                and target[0] != "="
                and isinstance(target[1], (int, float))
            ), f"Broken pointer: {word} -> {target_word}"
        else:
            d, z, c = entry
            assert d is None or isinstance(d, str), f"Invalid gloss type for {word}: {d}"
            assert isinstance(z, (int, float)), f"Invalid zipf type for {word}: {z}"
            assert c in {None, 0, 1, 2, 3, 4}, f"Invalid CEFR level for {word}: {c}"


def test_homograph_and_multisense_levels():
    dictionary, _, _ = load_assets()
    ns = load_train_ns(dictionary)
    resolve_entry = ns["resolve_entry"]

    for word in ("meer", "was", "kan", "wil"):
        res = resolve_entry(word)
        assert res is not None and res[2] == 0, f"Expected A1 (0) for {word}, got {res}"

    kabinet_entry = dictionary["kabinet"]
    assert isinstance(kabinet_entry, list) and kabinet_entry[0] is not None
    assert ";" in kabinet_entry[0]


def test_model_meta_and_onnx_inference():
    _, meta, sess = load_assets()
    assert len(meta["features"]) == 11
    assert meta["labels"] == ["A1", "A2", "B1", "B2", "C1", "C2"]
    assert len(meta["thresholds"]) == 5
    assert "feature_profiles" in meta
    assert "feature_importance" in meta
    assert set(meta["feature_profiles"].keys()) == set(meta["labels"])

    for label, profile in meta["feature_profiles"].items():
        assert set(profile.keys()) == set(meta["features"]), f"Missing feature keys in {label}"
        for bounds in profile.values():
            assert len(bounds) == 3 and bounds[0] <= bounds[1] <= bounds[2]

    input_name = sess.get_inputs()[0].name
    sample = np.zeros((1, len(meta["features"])), dtype=np.float32)
    out = sess.run(None, {input_name: sample})[0]
    assert out.shape == (1, 1)
    assert np.isfinite(out).all()