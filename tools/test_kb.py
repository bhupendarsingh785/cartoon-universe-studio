"""Tests for kb.py. Run: python test_kb.py"""
import datetime as dt
import json
import shutil
import tempfile
import unittest
from pathlib import Path

from kb import KB, KBError, main


def card(**kw):
    c = {
        "topic": "FFmpeg zoompan smooth zoom without jitter",
        "type": "method",
        "tags": ["ffmpeg", "video", "zoom"],
        "context": "CPU only, ffmpeg >= 6",
        "answer": "Upscale input first, then use zoompan with small increments.",
        "how_to_use": "ffmpeg -i in.png -vf scale=8000:-1,zoompan=... out.mp4 (tested)",
        "confidence": "TESTED",
        "sources": [{"url": "https://ffmpeg.org/ffmpeg-filters.html", "score": 8}],
    }
    c.update(kw)
    return c


class T(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.mkdtemp()
        self.kb = KB(Path(self.d) / "knowledge")
        self.kb.init()

    def tearDown(self):
        shutil.rmtree(self.d)

    def test_add_get_autofields(self):
        c = self.kb.add(card())
        self.assertEqual(c["id"], "ffmpeg-zoompan-smooth-zoom-without-jitter")
        self.assertEqual(self.kb.get(c["id"])["confidence"], "TESTED")
        self.assertTrue(c["recheck_after"])

    def test_validation(self):
        with self.assertRaises(KBError):
            self.kb.add(card(type="random"))
        with self.assertRaises(KBError):  # CONFIRMED needs 2 sources
            self.kb.add(card(confidence="CONFIRMED", topic="x y z"))
        with self.assertRaises(KBError):  # fake url
            self.kb.add(card(topic="abc def", sources=[{"url": "not a link"}]))

    def test_secret_blocked(self):
        with self.assertRaises(KBError):
            self.kb.add(card(topic="secret test", how_to_use="key sk-abcdefghijklmnopqrstuvwxyz123"))
        with self.assertRaises(KBError):
            self.kb.add(card(topic="secret test2", context="token ghp_" + "a" * 36))

    def test_duplicate_detection(self):
        self.kb.add(card())
        with self.assertRaises(KBError):
            self.kb.add(card(id="other-id"))
        self.kb.add(card(id="other-id"), force=True)

    def test_search_ranking(self):
        self.kb.add(card())
        self.kb.add(card(topic="Hugging Face CPU image to video model", tags=["ai-model", "video"],
                         answer="Use a small model on CPU", id="hf-cpu-video",
                         confidence="SINGLE SOURCE", how_to_use=""))
        hits = self.kb.search("ffmpeg zoom jitter")
        self.assertEqual(hits[0]["id"], "ffmpeg-zoompan-smooth-zoom-without-jitter")
        hits = self.kb.search("cpu video model")
        self.assertEqual(hits[0]["id"], "hf-cpu-video")
        self.assertIn("SINGLE SOURCE", hits[0]["warning"])
        self.assertEqual(self.kb.search("totally unrelated banana"), [])

    def test_hindi_tokens(self):
        self.kb.add(card(topic="हिंदी आवाज़ TTS model", tags=["tts", "hindi"], id="hindi-tts"))
        self.assertEqual(self.kb.search("हिंदी आवाज़")[0]["id"], "hindi-tts")

    def test_fast_tag_freshness(self):
        c = self.kb.add(card(topic="LLM price list", tags=["pricing"], id="llm-price"))
        days = (dt.date.fromisoformat(c["recheck_after"]) - dt.date.fromisoformat(c["learned"])).days
        self.assertEqual(days, 7)

    def test_stale(self):
        self.kb.add(card(learned="2020-01-01"))
        self.assertEqual(len(self.kb.stale()), 1)
        self.assertEqual(self.kb.search("ffmpeg zoom", include_stale=False), [])

    def test_failed_use_downgrades(self):
        c = self.kb.add(card())
        c = self.kb.record_use(c["id"], "failed", note="breaks on ffmpeg 7.1")
        self.assertEqual(c["confidence"], "UNRESOLVED")
        self.assertIn("breaks on ffmpeg 7.1", c["pitfalls"][-1])
        self.assertIn("FAILED", self.kb.search("ffmpeg zoom")[0]["warning"])

    def test_update_and_protected(self):
        c = self.kb.add(card())
        c = self.kb.update(c["id"], {"answer": "new answer"})
        self.assertEqual(c["answer"], "new answer")
        with self.assertRaises(KBError):
            self.kb.update(c["id"], {"times_used": 99})

    def test_delete_restore(self):
        c = self.kb.add(card())
        self.kb.delete(c["id"])
        with self.assertRaises(KBError):
            self.kb.get(c["id"])
        self.kb.restore(c["id"])
        self.assertTrue(self.kb.get(c["id"]))

    def test_ingest_report(self):
        report = "SUB-QUESTION: x\n```json\n" + json.dumps(card()) + "\n```\nend"
        self.assertEqual(len(self.kb.ingest(report)), 1)

    def test_check_and_stats(self):
        self.kb.add(card())
        (self.kb.cards_dir / "broken.json").write_text("{bad", encoding="utf-8")
        rep = self.kb.check()
        self.assertIn("broken", rep["problems"])
        self.assertEqual(self.kb.stats()["total"], 1)

    def test_invalid_id_path(self):
        with self.assertRaises(KBError):
            self.kb.get("../etc/passwd")

    def test_cli(self):
        root = str(Path(self.d) / "knowledge")
        f = Path(self.d) / "c.json"
        f.write_text(json.dumps(card()), encoding="utf-8")
        self.assertEqual(main(["--root", root, "add", str(f)]), 0)
        self.assertEqual(main(["--root", root, "search", "ffmpeg zoom"]), 0)
        self.assertEqual(main(["--root", root, "check"]), 0)


if __name__ == "__main__":
    import sys as _s
    if "-h" in _s.argv or "--help" in _s.argv:
        print("test_kb.py: Tests for kb.py. Run: python test_kb.py")
        _s.exit(0)

    unittest.main(verbosity=2)
