import json
import warnings
import numpy as np
import onnxmltools
from onnxmltools.convert.common.data_types import FloatTensorType
from sklearn.metrics import cohen_kappa_score, mean_absolute_error, recall_score
from sklearn.model_selection import StratifiedKFold

from modeling_utils import (
    apply_thresholds,
    build_model,
    compute_sample_weights,
    fit_thresholds,
    load_corpus,
)
from nlp_features import (
    CEFR_ORDER,
    EXTRA_DATA_PATH,
    FEATURES,
    META_PATH,
    MODEL_VERSION,
    NT2_LEVELS,
    ONNX_PATH,
    RARE_ZIPF_THRESHOLD,
    extract_features,
    load_dictionary,
)

warnings.filterwarnings("ignore")


def main() -> None:
    print("1. Loading unified dictionary.json and dataset...")
    dictionary = load_dictionary()
    df, stats = load_corpus()
    if stats["extra_rows"]:
        print(f"   Merging {stats['extra_rows']} rows from {EXTRA_DATA_PATH}...")

    y = df["target"].values
    counts_str = ", ".join(f"{lvl}:{int((y == i).sum())}" for i, lvl in enumerate(CEFR_ORDER))
    print(
        f"   Deduplicated corpus: {stats['before_n']} -> {stats['unique_n']} unique texts "
        f"(dropped {stats['dropped_conflicts']} conflicting duplicates)"
    )
    print(f"   Class counts: {counts_str}")

    print(f"2. Extracting 11 JS-parity features (v{MODEL_VERSION}) for {len(df)} texts...")
    X = np.array([extract_features(t, dictionary) for t in df["text"]], dtype=np.float32)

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
    with open(ONNX_PATH, "wb") as f:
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

    with open(META_PATH, "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=2)

    print(f"   Exported {ONNX_PATH} and {META_PATH}")

    sample_text = (
        "Het NOS Journaal in Makkelijke Taal heeft minder onderwerpen dan de andere journaals. "
        "De presentator geeft meer uitleg en er worden geen moeilijke woorden gebruikt. "
        "Ook het tempo en het gebruik van beeld is rustiger. "
        "Kijkers van het eerdere weekjournaal (NOS Nieuws van de Week) vinden dat prettig, zo blijkt uit hun reacties."
    )
    sample_feats = np.array([extract_features(sample_text, dictionary)], dtype=np.float32)
    raw_score = float(final_model.predict(sample_feats)[0])
    pred_label = CEFR_ORDER[int(apply_thresholds([raw_score], final_thresholds)[0])]

    print("\n5. Python Parity Check (NOS Journaal snippet):")
    for fname, val in zip(FEATURES, sample_feats[0]):
        print(f"   {fname:20s}: {val:.4f}")
    print(f"   Raw Score           : {raw_score:.4f} -> {pred_label}")


if __name__ == "__main__":
    main()