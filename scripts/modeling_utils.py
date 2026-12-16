from pathlib import Path
from hashlib import sha256
import json
import subprocess
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.model_selection import StratifiedGroupKFold
import numpy as np
import pandas as pd
import xgboost as xgb
from scipy.optimize import minimize

from nlp_features import CEFR_MAP, DATA_PATH, EXTRA_DATA_PATH, DICT_PATH, ROOT_DIR

DIAGNOSTICS = ROOT_DIR / "model" / "validation.npz"


def fingerprint(df):
    digest = sha256(DICT_PATH.read_bytes())
    digest.update(df.to_json(orient="records").encode())
    return digest.hexdigest()


def browser_sections(texts, X):
    """Check all eleven features and collect the actual browser inference rows."""
    process = subprocess.run(
        ["node", str(ROOT_DIR / "scripts" / "validation_rows.mjs")],
        input=json.dumps(list(texts)), text=True, stdout=subprocess.PIPE, check=True,
    )
    rows = json.loads(process.stdout)
    browser_features = np.asarray([r["features"] for r in rows], dtype=np.float32)
    np.testing.assert_array_equal(browser_features, X)
    lengths = np.array([r["words"] for r in rows])
    sections = {i: (np.array([s["features"] for s in r["sections"]], np.float32),
                    [s["words"] for s in r["sections"]])
                for i, r in enumerate(rows) if len(r["sections"]) > 1}
    return lengths, sections


def validation_predictions(model, X, valid, sections, contributions=False):
    """Use the same word weighting for section scores and SHAP contributions."""
    def predict(rows):
        if contributions:
            return model.get_booster().predict(xgb.DMatrix(rows), pred_contribs=True)[:, :-1]
        return model.predict(rows)

    result = predict(X[valid]).astype(float)
    for position, row in enumerate(valid):
        if row in sections:
            features, weights = sections[row]
            result[position] = np.average(predict(features), axis=0, weights=weights)
    return result


def document_groups(df):
    """Keep related titles and near-duplicate texts together across folds."""
    parents = list(range(len(df)))

    def root(i):
        while parents[i] != i:
            parents[i] = parents[parents[i]]
            i = parents[i]
        return i

    titles = {}
    for i, doc in enumerate(df.document_id):
        if doc:
            parents[root(i)] = root(titles.setdefault(doc, i))
    vectors = TfidfVectorizer(ngram_range=(3, 3)).fit_transform(df.text)
    similar = (vectors @ vectors.T).tocoo()
    for i, j, score in zip(similar.row, similar.col, similar.data):
        if i < j and score > 0.80:
            parents[root(j)] = root(i)
    return np.array([root(i) for i in range(len(df))])


def validation_folds(y, groups, reference, extra, splits=5):
    """Rule-labeled rows may supplement training only. Exclude related rows."""
    cv = StratifiedGroupKFold(n_splits=splits, shuffle=True, random_state=42)
    for it, iv in cv.split(reference, y[reference], groups[reference]):
        valid = reference[iv]
        allowed = extra[~np.isin(groups[extra], groups[valid])]
        yield np.sort(np.r_[reference[it], allowed]), valid


def load_corpus(
    data_path: Path = DATA_PATH,
    extra_data_path: Path = EXTRA_DATA_PATH,
) -> tuple[pd.DataFrame, dict]:
    df = pd.read_json(data_path)
    if "category" in df.columns:
        df = df[df["category"] == "reference"]

    df = df.copy()
    df["origin"] = "reference"
    df["source"] = df.get("source_name", "ELG")
    df["document_id"] = df.get("title", "")
    extra_rows = 0
    if extra_data_path.exists():
        extra_df = pd.read_json(extra_data_path)
        if "category" in extra_df.columns:
            extra_df = extra_df[extra_df["category"].isin(["reference", "rule"])]
        extra_df = extra_df.copy()
        extra_df["origin"] = "rule"
        if "source" not in extra_df:
            extra_df["source"] = "supplemental"
        extra_df["text"] = extra_df["text"].str.strip()
        extra_df = extra_df[~extra_df["text"].isin(df.text.str.strip())]
        extra_rows = len(extra_df)
        df = pd.concat([df, extra_df], ignore_index=True)

    df = df.dropna(subset=["cefr_level", "text"]).copy()
    df["text"] = df["text"].str.strip()
    df["cefr_level"] = df["cefr_level"].str.replace("+", "", regex=False)
    df["target"] = df["cefr_level"].map(CEFR_MAP)
    df = df.dropna(subset=["target"]).copy()
    df["target"] = df["target"].astype(int)

    # Collapse duplicate passages and drop contradictory multi-band labels (spread >= 2)
    df["document_id"] = df.document_id.fillna("").str.strip()
    df = df[df.text != ""]
    before_n = len(df)
    grouped = df.groupby("text", as_index=False).agg(
        origin=("origin", "first"),
        source=("source", "first"),
        document_id=("document_id", "first"),
        target_median=("target", "median"),
        target_spread=("target", lambda s: int(s.max() - s.min())),
    )
    df = grouped[grouped["target_spread"] <= 1].copy()
    df["target"] = df["target_median"].round().astype(int)
    df = df.reset_index(drop=True)

    stats = {
        "extra_rows": extra_rows,
        "before_n": before_n,
        "unique_n": len(df),
        "dropped_conflicts": len(grouped) - len(df),
    }
    return df, stats


def apply_thresholds(scores, thresholds):
    return np.digitize(scores, thresholds)


def fit_thresholds(y_true, raw_scores):
    init = [0.5, 1.5, 2.5, 3.5, 4.5]

    # Reuse the fixed six-class marginals across optimizer calls.
    counts = np.bincount(y_true, minlength=6)
    costs = np.subtract.outer(np.arange(6), np.arange(6)) ** 2

    def loss(t):
        if t[0] <= 0 or t[-1] >= 5 or np.any(np.diff(t) < 0.001):
            return 1.0
        preds = apply_thresholds(raw_scores, t)
        table = np.bincount(6 * y_true + preds, minlength=36).reshape(6, 6)
        expected = counts @ costs @ table.sum(axis=0) / len(y_true)
        qwk = 1 - (costs * table).sum() / expected if expected else 0
        macro_rec = (table.diagonal() / counts.clip(min=1)).mean()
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


def build_model(eval_metric: str | None = None):
    params = dict(
        objective="reg:squarederror",
        n_estimators=200,
        learning_rate=0.04,
        max_depth=4,
        min_child_weight=5,
        subsample=0.8,
        colsample_bytree=0.8,
        random_state=42,
        n_jobs=3,
    )
    if eval_metric is not None:
        params["eval_metric"] = eval_metric
    return xgb.XGBRegressor(**params)
