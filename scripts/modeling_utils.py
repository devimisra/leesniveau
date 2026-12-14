from pathlib import Path
import numpy as np
import pandas as pd
import xgboost as xgb
from scipy.optimize import minimize
from sklearn.metrics import cohen_kappa_score, recall_score

from nlp_features import CEFR_MAP, CEFR_ORDER, DATA_PATH, EXTRA_DATA_PATH


def load_corpus(
    data_path: Path = DATA_PATH,
    extra_data_path: Path = EXTRA_DATA_PATH,
) -> tuple[pd.DataFrame, dict]:
    df = pd.read_json(data_path)
    if "category" in df.columns:
        df = df[df["category"] == "reference"]

    extra_rows = 0
    if extra_data_path.exists():
        extra_df = pd.read_json(extra_data_path)
        if "category" in extra_df.columns:
            extra_df = extra_df[extra_df["category"] == "reference"]
        extra_rows = len(extra_df)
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
    )
    if eval_metric is not None:
        params["eval_metric"] = eval_metric
    return xgb.XGBRegressor(**params)
