import json
import onnxruntime as ort
import numpy as np
import onnxmltools
from onnxmltools.convert.common.data_types import FloatTensorType
from sklearn.metrics import cohen_kappa_score, mean_absolute_error, recall_score


from modeling_utils import (
    apply_thresholds,
    build_model,
    compute_sample_weights,
    fit_thresholds,
    load_corpus,
    validation_folds,
    document_groups,
    DIAGNOSTICS,
    fingerprint,
    browser_sections,
    validation_predictions,
)
from nlp_features import (
    CEFR_ORDER,
    FEATURES,
    META_PATH,
    MODEL_VERSION,
    NT2_LEVELS,
    ONNX_PATH,
    RARE_ZIPF_THRESHOLD,
    extract_features,
    load_dictionary,
)

def select_config(X, y, sections, groups, reference, extra):
    """Calibrate and select on inner out-of-fold predictions for ELG only."""
    folds = list(validation_folds(y, groups, reference, extra, splits=4))
    best = None
    for power in (0.0, 0.5, 0.75, 1.0):
        scores = np.full(len(y), np.nan)
        for train, valid in folds:
            model = build_model()
            model.fit(X[train], y[train], sample_weight=compute_sample_weights(y[train], power))
            scores[valid] = validation_predictions(model, X, valid, sections)
        truth, raw = y[reference], scores[reference]
        assert np.isfinite(raw).all()
        for mode, cuts in (("default", [0.5, 1.5, 2.5, 3.5, 4.5]),
                           ("tuned", fit_thresholds(truth, raw))):
            pred = apply_thresholds(raw, cuts)
            utility = (0.75 * cohen_kappa_score(truth, pred, weights="quadratic")
                       + 0.25 * recall_score(truth, pred, average="macro"))
            if best is None or utility > best[0]:
                best = (utility, power, mode, cuts)
    return best[1:]


def main() -> None:
    dictionary = load_dictionary()
    df, stats = load_corpus()
    y = df.target.to_numpy()
    groups = document_groups(df)
    ref = np.flatnonzero(df.origin == "reference")
    extra = np.flatnonzero(df.origin == "rule")
    print(stats, "ELG validation rows", len(ref), "training-only", len(extra))
    X = np.array([extract_features(t, dictionary) for t in df.text], np.float32)
    lengths, sections = browser_sections(df.text, X)
    print(f"Python and JS match on {len(X)} texts. Section scoring for {len(sections)} texts.")
    raw = np.full(len(y), np.nan)
    pred = np.full(len(y), -1)
    contributions = np.zeros_like(X)
    train_curves, val_curves, settings = [], [], []
    for fold, (train, valid) in enumerate(validation_folds(y, groups, ref, extra), 1):
        # Exclude even related supplemental rows from the inner model search.
        power, mode, cuts = select_config(X, y, sections, groups, np.intersect1d(train, ref),
                                          np.intersect1d(train, extra))
        settings.append(dict(fold=fold, power=power, mode=mode, thresholds=cuts))
        print(settings[-1])
        model = build_model(eval_metric="rmse")
        weights = compute_sample_weights(y[train], power)
        model.fit(X[train], y[train], sample_weight=weights, verbose=False,
                  eval_set=[(X[train], y[train]), (X[valid], y[valid])],
                  sample_weight_eval_set=[weights, compute_sample_weights(y[valid], power)])
        history = model.evals_result()
        train_curves.append(history["validation_0"]["rmse"])
        val_curves.append(history["validation_1"]["rmse"])
        raw[valid] = validation_predictions(model, X, valid, sections)
        pred[valid] = apply_thresholds(raw[valid], cuts)
        contributions[valid] = validation_predictions(model, X, valid, sections, contributions=True)

    assert np.isfinite(raw[ref]).all() and (pred[extra] == -1).all()
    best_power, mode, final_thresholds = select_config(X, y, sections, groups, ref, extra)
    print("Nested ELG QWK", cohen_kappa_score(y[ref], pred[ref], weights="quadratic"),
          "MAE", mean_absolute_error(y[ref], pred[ref]))
    print("Final configuration", best_power, mode, final_thresholds)
    digest = fingerprint(df)
    DIAGNOSTICS.parent.mkdir(exist_ok=True)
    np.savez_compressed(DIAGNOSTICS, fingerprint=digest, features=X[ref],
                        lengths=np.asarray(lengths)[ref], raw=raw[ref], pred=pred[ref],
                        shap=contributions[ref], train=train_curves, valid=val_curves,
                        settings=json.dumps(settings))

    print("4. Training final 11-feature (200-tree) model & exporting ONNX...")
    sw_full = compute_sample_weights(y, power=best_power)
    final_model = build_model()
    final_model.fit(X, y, sample_weight=sw_full)

    initial_type = [("float_input", FloatTensorType([None, X.shape[1]]))]
    onnx_model = onnxmltools.convert_xgboost(final_model, initial_types=initial_type)
    onnx_model.graph.name = "LeesNiveau"
    exported = onnx_model.SerializeToString()
    session = ort.InferenceSession(exported)
    actual = session.run(None, {"float_input": X})[0].ravel()
    expected = final_model.predict(X)
    np.testing.assert_allclose(actual, expected, atol=1e-5)
    np.testing.assert_array_equal(apply_thresholds(actual, final_thresholds),
                                  apply_thresholds(expected, final_thresholds))
    ONNX_PATH.write_bytes(exported)

    feature_profiles = {}
    for idx, label in enumerate(CEFR_ORDER):
        cls_rows = X[ref[y[ref] == idx]]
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
        "training": dict(power=best_power, mode=mode, fingerprint=digest,
                         reference_rows=len(ref), training_only_rows=len(extra)),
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

    print(f"ONNX parity verified on {len(X)} rows.")


if __name__ == "__main__":
    main()
