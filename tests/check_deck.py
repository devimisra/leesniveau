"""Inspect a browser-generated Anki package without installing Anki in CI."""
import hashlib
import html
import json
from pathlib import Path
import sqlite3
import sys
import tempfile
import zipfile


def check_deck(path):
    with zipfile.ZipFile(path) as archive, tempfile.TemporaryDirectory() as tmp:
        assert sorted(archive.namelist()) == ["collection.anki2", "media"]
        assert json.loads(archive.read("media")) == {}
        db = sqlite3.connect(archive.extract("collection.anki2", tmp))
        try:
            assert db.execute("PRAGMA integrity_check").fetchone() == ("ok",)
            ver, models, decks = db.execute("SELECT ver, models, decks FROM col").fetchone()
            assert ver == 11
            model, = json.loads(models).values()
            deck, = json.loads(decks).values()
            assert deck["name"] == "LeesNiveau"
            assert [field["name"] for field in model["flds"]] == ["Dutch", "English", "Label", "Sentence"]
            template, = model["tmpls"]
            assert "{{Dutch}}" in template["qfmt"]
            for field in ("{{English}}", "{{Label}}", "{{Sentence}}"):
                assert field in template["afmt"]
            result = {}
            rows = db.execute("""
                SELECT n.guid, n.mid, n.tags, n.flds, n.csum, c.did, c.type, c.queue
                FROM notes n JOIN cards c ON n.id = c.nid ORDER BY c.due
            """)
            for guid, mid, tags, fields, checksum, did, card_type, queue in rows:
                assert guid and guid not in result
                assert (mid, did, card_type, queue) == (model["id"], deck["id"], 0, 0)
                assert "<" not in fields and "[sound:" not in fields
                front, gloss, label, sentence = map(html.unescape, fields.split("\x1f"))
                assert checksum == int(hashlib.sha1(front.encode()).hexdigest()[:8], 16)
                assert tags.split() == [label.split(" · ")[0].replace(" ", "_")]
                result[guid] = [front, gloss, label, sentence]
            assert len(result) == db.execute("SELECT count(*) FROM notes").fetchone()[0]
            assert len(result) == db.execute("SELECT count(*) FROM cards").fetchone()[0]
            return result
        finally:
            db.close()


if __name__ == "__main__":
    print(json.dumps(check_deck(Path(sys.argv[1]))))
