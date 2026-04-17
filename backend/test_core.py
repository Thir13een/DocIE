import unittest

from re_extraction import _extract_json_payload, _normalize_relations
from summarizer import summarize_with_details


class SummarizerTests(unittest.TestCase):
    def test_top_trigrams_are_descending(self):
        result = summarize_with_details(
            "alpha beta gamma. alpha beta gamma. delta echo foxtrot.",
            top_k=2,
        )

        self.assertEqual(result["top_trigrams_order"], "desc")
        self.assertEqual(result["top_trigrams"][0]["trigram"], "alpha beta gamma")
        self.assertEqual(result["top_trigrams"][0]["count"], 2)


class RelationParserTests(unittest.TestCase):
    def test_fenced_json_array(self):
        raw = """```json
[
  {"subject": "Alice", "relation": "works_at", "object": "OpenAI", "evidence": "Alice works at OpenAI."}
]
```"""

        relations = _normalize_relations(_extract_json_payload(raw))

        self.assertEqual(relations[0]["subject"], "Alice")
        self.assertEqual(relations[0]["evidence"], "Alice works at OpenAI.")

    def test_wrapped_relations_and_aliases(self):
        raw = '{"relations":[{"source":"Alice","predicate":"works_at","target":"OpenAI"}]}'

        relations = _normalize_relations(_extract_json_payload(raw))

        self.assertEqual(
            relations,
            [
                {
                    "subject": "Alice",
                    "relation": "works_at",
                    "object": "OpenAI",
                    "evidence": None,
                }
            ],
        )

    def test_jsonish_unquoted_keys(self):
        raw = "[{subject: 'Alice', relation: 'works_at', object: 'OpenAI'}]"

        relations = _normalize_relations(_extract_json_payload(raw))

        self.assertEqual(relations[0]["subject"], "Alice")
        self.assertEqual(relations[0]["relation"], "works_at")


if __name__ == "__main__":
    unittest.main()
