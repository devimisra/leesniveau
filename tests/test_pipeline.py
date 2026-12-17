import json
from pathlib import Path
import sys
import re
import numpy as np
import onnxruntime as ort

ROOT = Path(__file__).resolve().parent.parent
WEB_DIR = ROOT / "web"
SCRIPTS_DIR = ROOT / "scripts"
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from nlp_features import load_dictionary, resolve_entry  # noqa: E402


def load_assets():
    dictionary = load_dictionary(WEB_DIR / "dictionary.json")
    meta = json.loads((WEB_DIR / "model_meta.json").read_text(encoding="utf-8"))
    sess = ort.InferenceSession(str(WEB_DIR / "leesniveau_model.onnx"))
    return dictionary, meta, sess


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

    for word in ("meer", "was", "kan", "wil"):
        res = resolve_entry(word, dictionary)
        assert res is not None and res[3] == 0, f"Expected A1 (0) for {word}, got {res}"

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


def test_web_version_lockstep():
    app_js = (WEB_DIR / "app.js").read_text(encoding="utf-8")
    sw_js = (WEB_DIR / "sw.js").read_text(encoding="utf-8")
    readme = (ROOT / "README.md").read_text(encoding="utf-8")

    app_match = re.search(r'const\s+APP_VERSION\s*=\s*"([^"]+)"', app_js)
    sw_match = re.search(r'const\s+CACHE_NAME\s*=\s*"leesniveau-v([^"]+)"', sw_js)
    assert app_match, "APP_VERSION not found in web/app.js"
    assert sw_match, "CACHE_NAME not found in web/sw.js"

    version = app_match.group(1)
    assert sw_match.group(1) == version, f"sw.js CACHE_NAME ({sw_match.group(1)}) != APP_VERSION ({version})"

    for fname in ("index.html", "app.js", "worker.js", "context.js", "quality.js"):
        text = (WEB_DIR / fname).read_text(encoding="utf-8")
        found = re.findall(r"\?v=([0-9]+\.[0-9]+\.[0-9]+)", text)
        assert found, f"Expected ?v= query tags in web/{fname}"
        assert all(v == version for v in found), f"Version drift in web/{fname}: {found} (expected {version})"

    readme_sw = re.search(r"Service Worker\s*\(`v([^`]+)`\)", readme)
    if readme_sw:
        assert readme_sw.group(1) == version, f"README.md Service Worker (v{readme_sw.group(1)}) != {version}"

def test_dictionary_glosses_and_surface_levels():
    dictionary = load_dictionary()
    for word, verb in {"las": "lezen", "was": "zijn", "weet": "weten", "kan": "kunnen"}.items():
        assert verb in resolve_entry(word, dictionary)[1]
    for word in ("kilo", "chocola"):
        assert resolve_entry(word, dictionary)[3] == 0
    assert all(len(entry[0] or "") <= 115 for entry in dictionary.values())
    assert all(entry[2] in {None, 0, 1, 2, 3, 4} for entry in dictionary.values())


def test_cefr_enrichment_is_idempotent():
    from enrich_dict_cefr import enrich_dictionary

    data = {"werken": ["to work", 5, 0], "werkloos": ["unemployed", 4, None],
            "werkloosheid": ["unemployment", 4, None], "werklozen": ["=", "werkloos", None]}
    direct = {"werken": 0}
    assert enrich_dictionary(data, direct) == (1, 1)
    assert enrich_dictionary(data, direct) == (0, 0)
    assert data["werkloosheid"][2] is None
    assert data["werklozen"][2] == 1


def test_training_metadata():
    from nlp_features import FEATURES, MODEL_VERSION

    meta = json.loads((WEB_DIR / "model_meta.json").read_text())
    assert meta["version"] == MODEL_VERSION
    assert meta["features"] == FEATURES
    assert np.all(np.diff(meta["thresholds"]) > 0)
    assert meta["training"]["reference_rows"] > 0
    assert meta["training"]["mode"] in ("default", "tuned")


def test_learner_gloss_selection():
    """Exercise form and synonym resolution independently of the raw dump."""
    from learner_glosses import learner_definitions

    def sense(pos, definition):
        return pos, 0, 0, 0, definition

    raw = {
        "testvorm": [sense("name", "a surname")],
        "doel": [sense("noun", "goal"), sense("verb", "to aim")],
        "alias": [sense("verb", "synonym of doel")],
        "dorpje": [sense("name", "a village in Limburg")],
        "twee": [sense("noun", "synonym of een")],
        "een": [sense("noun", "synonym of twee")],
        "dubbel": [sense("verb", "to double"), sense("name", "a surname")],
    }
    forms = {"testvorm": [("verb", "alias")], "dorpje": [("adj", "doel")]}
    original = {word: entries[0][-1] for word, entries in raw.items()}
    original["dubbel"] = "a double; to double; a surname"
    changes = learner_definitions(raw, forms, original, "; ".join)
    assert changes["testvorm"] == changes["alias"] == "to aim"
    assert changes["dubbel"] == "a double; to double"
    assert not {"dorpje", "een", "twee"}.intersection(changes)
