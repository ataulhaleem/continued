import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from fasta import parse_header, gc_content  # noqa: E402


class FastaTests(unittest.TestCase):
    def test_parse_header_splits_id_and_description(self):
        self.assertEqual(parse_header(">seq1 maize chromosome 4"), {"id": "seq1", "description": "maize chromosome 4"})

    def test_gc_content_simple(self):
        self.assertEqual(gc_content("GGCC"), 1.0)
        self.assertEqual(gc_content("ATAT"), 0.0)

    def test_gc_content_ignores_ambiguity_codes(self):
        # Fails on purpose: the FIXME in fasta.py. Harness 04 reports it; exercise 3 fixes it.
        self.assertEqual(gc_content("GCNN"), 1.0)


if __name__ == "__main__":
    unittest.main()
