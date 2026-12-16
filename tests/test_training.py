"""Small synthetic fixtures for training and corpus collection, without downloads."""
import json
from pathlib import Path
import sys

import numpy as np
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
pd = pytest.importorskip("pandas")
pytest.importorskip("xgboost")
pytest.importorskip("pyarrow")
pytest.importorskip("fsspec")
pytest.importorskip("sklearn")

import build_extra_corpus as extra
from modeling_utils import document_groups, load_corpus, validation_folds


def test_validation_never_sees_rule_labels_or_related_documents(tmp_path):
    base = tmp_path / "base.json"
    supplemental = tmp_path / "extra.json"
    records = [{"text": f"artikel{i} over onderwerp{i}", "cefr_level": "B1", "title": f"title{i // 2}"}
               for i in range(12)]
    base.write_text(json.dumps(records))
    supplemental.write_text(json.dumps([
        {"text": "wet met andere inhoud", "category": "rule", "cefr_level": "C2", "document_id": "title0"},
        {"text": "kort nieuw verhaal", "category": "reference", "cefr_level": "A1"},
        {"text": records[0]["text"], "category": "rule", "cefr_level": "C2"},
    ]))
    frame, stats = load_corpus(base, supplemental)
    assert stats["extra_rows"] == 2
    groups = document_groups(frame)
    ref = np.flatnonzero(frame.origin == "reference")
    rules = np.flatnonzero(frame.origin == "rule")
    seen = []
    for train, valid in validation_folds(frame.target.to_numpy(), groups, ref, rules, 3):
        assert not set(groups[train]).intersection(groups[valid])
        assert set(valid).isdisjoint(rules)
        assert set(train).intersection(rules)
        seen.extend(valid)
    assert sorted(seen) == list(ref)


def test_parquet_row_limit_and_column_choice(tmp_path, monkeypatch):
    path = tmp_path / "test.parquet"
    pd.DataFrame({"text": ["a", "b", "c"], "result": ["x", "y", "z"]}).to_parquet(path)
    monkeypatch.setattr(extra, "fetch_json", lambda url: {"parquet_files": [{"url": str(path)}]})
    assert list(extra.iter_documents("fixture", "A1", 2)) == ["x", "y"]
    assert list(extra.iter_documents("fixture", "C1", 2)) == ["a", "b"]


def test_flush_final_passage():
    doc = " ".join(["a" * 100 + "."] * 17)
    passages = extra.extract_passages_from_doc(doc)
    assert len(passages) == 3
    assert len(passages[-1]) >= 200
