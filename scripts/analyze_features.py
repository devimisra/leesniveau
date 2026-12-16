import json
import numpy as np
import pandas as pd
import shap
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from sklearn.metrics import (
    classification_report,
    cohen_kappa_score,
    confusion_matrix,
    mean_absolute_error,
    recall_score,
)
from modeling_utils import DIAGNOSTICS, fingerprint, load_corpus
from nlp_features import CEFR_ORDER, FEATURES, LOG_DIR, META_PATH, MODEL_VERSION


def main() -> None:
    LOG_DIR.mkdir(parents=True, exist_ok=True)
    df, _ = load_corpus()
    meta = json.loads(META_PATH.read_text(encoding="utf-8"))
    digest = fingerprint(df)
    if not DIAGNOSTICS.exists() or meta["training"]["fingerprint"] != digest:
        raise RuntimeError("Run scripts/train_model.py before regenerating diagnostics.")
    df = df[df.origin == "reference"].reset_index(drop=True)
    y = df.target.to_numpy()
    with np.load(DIAGNOSTICS) as data:
        if str(data["fingerprint"]) != digest:
            raise RuntimeError("Validation data is stale. Rerun training.")
        X = pd.DataFrame(data["features"], columns=FEATURES)
        df["num_words"] = data["lengths"]
        oof_raw, oof_tuned, oof_shap = data["raw"], data["pred"], data["shap"]
        train_rmse_folds, val_rmse_folds = data["train"], data["valid"]
        print("Outer fold configurations", data["settings"])
    final_thresholds = meta["thresholds"]

    print("\n--- Dataset Overview ---")
    for idx, lvl in enumerate(CEFR_ORDER):
        sub = df[df["target"] == idx]
        print(
            f"   {lvl}: {len(sub):4d} texts ({len(sub)/len(df):5.1%}) | "
            f"median words: {sub['num_words'].median():5.0f} | "
            f"min/max: {sub['num_words'].min():3d}/{sub['num_words'].max():4d}"
        )

    diffs = np.abs(y - oof_tuned)
    print("\n--- Nested 5-Fold OOF Metrics (ELG only) ---")
    print(
        f"   Exact: {np.mean(diffs == 0):.1%} | Adj(±1): {np.mean(diffs <= 1):.1%} | "
        f"Off(≥2): {np.mean(diffs >= 2):.1%} | MAE: {mean_absolute_error(y, oof_tuned):.3f} | "
        f"QWK: {cohen_kappa_score(y, oof_tuned, weights='quadratic'):.3f} | "
        f"Macro Recall: {recall_score(y, oof_tuned, average='macro'):.1%}"
    )
    print("\n--- Per-Class Classification Report (OOF) ---")
    print(classification_report(y, oof_tuned, target_names=CEFR_ORDER, digits=3))

    df["oof_raw"] = oof_raw
    df["oof_pred"] = oof_tuned
    df["abs_err"] = diffs
    df["len_bucket"] = pd.cut(
        df["num_words"],
        bins=[0, 29, 80, 200, 500, np.inf], include_lowest=True,
        labels=["<30", "30-80", "81-200", "201-500", "501+"],
    )
    print("--- Performance by Text Length (Words) ---")
    for bucket, grp in df.groupby("len_bucket", observed=False):
        if len(grp) == 0:
            continue
        print(
            f"   {str(bucket):8s} (n={len(grp):4d}) | "
            f"Exact: {(grp['abs_err'] == 0).mean():5.1%} | "
            f"Adj(±1): {(grp['abs_err'] <= 1).mean():5.1%} | "
            f"Off(≥2): {(grp['abs_err'] >= 2).mean():5.1%} | "
            f"MAE: {grp['abs_err'].mean():.3f}"
        )

    print(f"\n4. Saving diagnostic plots to {LOG_DIR}/...")

    # --- Plot 1: Learning Curves ---
    mean_tr_rmse = np.mean(train_rmse_folds, axis=0)
    mean_va_rmse = np.mean(val_rmse_folds, axis=0)
    std_va_rmse = np.std(val_rmse_folds, axis=0)
    rounds = np.arange(1, len(mean_tr_rmse) + 1)
    best_round = int(np.argmin(mean_va_rmse)) + 1

    plt.figure(figsize=(9, 5))
    plt.plot(rounds, mean_tr_rmse, label="Train RMSE (weighted)", color="#2563eb", lw=2)
    plt.plot(rounds, mean_va_rmse, label="Val RMSE (weighted)", color="#dc2626", lw=2)
    plt.fill_between(rounds, mean_va_rmse - std_va_rmse, mean_va_rmse + std_va_rmse, color="#dc2626", alpha=0.15)
    plt.axvline(best_round, color="#0f172a", ls="--", lw=1.2, label=f"Best Val Round ({best_round}: {mean_va_rmse[best_round-1]:.3f})")
    plt.xlabel("Boosting Round (Trees)")
    plt.ylabel("Weighted RMSE")
    plt.title(f"5-Fold CV Learning Curve (XGBRegressor, 11 Features, v{MODEL_VERSION})")
    plt.legend()
    plt.grid(alpha=0.25)
    plt.tight_layout()
    plt.savefig(LOG_DIR / "learning_curves.png", dpi=150)
    plt.close()

    # --- Plot 2: OOF Confusion Matrix ---
    cm = confusion_matrix(y, oof_tuned, labels=range(6))
    cm_norm = cm / cm.sum(axis=1, keepdims=True)

    fig, ax = plt.subplots(figsize=(8, 6.5))
    im = ax.imshow(cm_norm, cmap="Blues", vmin=0, vmax=1)
    ax.set_xticks(range(6))
    ax.set_yticks(range(6))
    ax.set_xticklabels(CEFR_ORDER)
    ax.set_yticklabels(CEFR_ORDER)
    ax.set_xlabel("Predicted CEFR Level")
    ax.set_ylabel("True CEFR Level")
    ax.set_title(f"5-Fold OOF Confusion Matrix (Row % and Count, v{MODEL_VERSION})")

    for i in range(6):
        for j in range(6):
            pct = cm_norm[i, j] * 100
            cnt = cm[i, j]
            color = "white" if cm_norm[i, j] > 0.5 else "#0f172a"
            ax.text(j, i, f"{pct:.1f}%\n({cnt})", ha="center", va="center", color=color, fontsize=9)

    plt.colorbar(im, ax=ax, label="Row Proportion")
    plt.tight_layout()
    plt.savefig(LOG_DIR / "confusion_matrix_oof.png", dpi=150)
    plt.close()

    # --- Plot 3: Continuous OOF Score Distribution vs. Cutpoints ---
    plt.figure(figsize=(9, 5.5))
    grouped_scores = [oof_raw[y == i] for i in range(6)]
    bp = plt.boxplot(grouped_scores, tick_labels=CEFR_ORDER, patch_artist=True, showfliers=True)
    colors = ["#dcfce7", "#d1fae5", "#fef9c3", "#ffedd5", "#fee2e2", "#f3e8ff"]
    for patch, c in zip(bp["boxes"], colors):
        patch.set_facecolor(c)

    for t_val, boundary in zip(final_thresholds, ["A1|A2", "A2|B1", "B1|B2", "B2|C1", "C1|C2"]):
        plt.axhline(t_val, color="#dc2626", ls="--", lw=1, alpha=0.8)
        plt.text(6.55, t_val, f"{boundary} ({t_val:.2f})", va="center", fontsize=8, color="#991b1b")

    plt.xlim(0.5, 7.2)
    plt.xlabel("True CEFR Level")
    plt.ylabel("Predicted Raw Score (OOF)")
    plt.title(f"OOF Regression Score Distributions vs. Calibrated Cutpoints (v{MODEL_VERSION})")
    plt.grid(axis="y", alpha=0.25)
    plt.tight_layout()
    plt.savefig(LOG_DIR / "score_distributions.png", dpi=150)
    plt.close()

    # --- Plot 4: Native XGBoost Gain Importance ---
    fig, ax = plt.subplots(figsize=(9, 6))
    gain = pd.Series(meta["feature_importance"]).sort_values()
    gain.plot.barh(ax=ax)
    ax.set_title(f"Normalized XGBoost gain (v{MODEL_VERSION})")
    plt.tight_layout()
    plt.savefig(LOG_DIR / "xgboost_gain.png", dpi=150)
    plt.close()

    # --- Plot 5A: OOF SHAP Beeswarm ---
    plt.figure(figsize=(10, 6.5))
    shap.summary_plot(oof_shap, X, show=False)
    plt.title(f"Out-of-Fold SHAP Values (11 Features, v{MODEL_VERSION})")
    plt.tight_layout()
    plt.savefig(LOG_DIR / "shap_beeswarm.png", dpi=150)
    plt.close()

    # --- Plot 5B: OOF SHAP Global Bar Plot ---
    plt.figure(figsize=(9, 5.5))
    shap.summary_plot(oof_shap, X, plot_type="bar", show=False)
    plt.title(f"Mean |SHAP| Impact on CEFR Score (5-Fold OOF, 11 Features, v{MODEL_VERSION})")
    plt.tight_layout()
    plt.savefig(LOG_DIR / "shap_bar.png", dpi=150)
    plt.close()

    # --- Error Analysis: Export Severe Errors (Off by >= 2 levels) ---
    severe = df[df["abs_err"] >= 2].copy()
    severe["true_label"] = severe["target"].map(lambda i: CEFR_ORDER[i])
    severe["pred_label"] = severe["oof_pred"].map(lambda i: CEFR_ORDER[i])
    severe["raw_err"] = np.abs(severe["target"] - severe["oof_raw"])
    severe["text_preview"] = severe["text"].str.replace(r"\s+", " ", regex=True).str.slice(0, 140).str.rstrip()
    severe = severe.sort_values(by="raw_err", ascending=False)

    err_cols = ["true_label", "pred_label", "oof_raw", "num_words", "text_preview"]
    severe[err_cols].to_csv(LOG_DIR / "severe_errors.csv", index=False)

    print(f"\n5. Saved 6 plots + {len(severe)} severe errors to {LOG_DIR}/")
    print("\n--- Top 8 Worst OOF Predictions (Off by ≥2 Levels) ---")
    for _, r in severe.head(8).iterrows():
        print(
            f"   True {r['true_label']} -> Pred {r['pred_label']} (raw {r['oof_raw']:.2f}, "
            f"{int(r['num_words'])} words): {r['text_preview']}..."
        )


if __name__ == "__main__":
    main()
