import re
from collections import Counter


def _tokenize(text: str) -> list[str]:
    return re.findall(r"\b\w+\b", text.lower())


def _ngrams(tokens: list[str], n: int) -> list[tuple]:
    return [tuple(tokens[i : i + n]) for i in range(len(tokens) - n + 1)]


def _split_sentences(text: str) -> list[str]:
    sentences = re.split(r"(?<=[.!?])\s+", text.strip())
    return [s.strip() for s in sentences if s.strip()]


def summarize(text: str, n: int = 3, top_k: int = 5) -> str:
    """
    Summarize text using trigram frequency scoring.

    Args:
        text:  Input document text.
        n:     N-gram size (default 3 = trigrams).
        top_k: Number of sentences to include in summary.

    Returns:
        Summary string composed of highest-scoring sentences.
    """
    sentences = _split_sentences(text)
    if len(sentences) <= top_k:
        return text

    all_tokens = _tokenize(text)
    ngram_freq = Counter(_ngrams(all_tokens, n))

    scores: dict[int, float] = {}
    for idx, sentence in enumerate(sentences):
        tokens = _tokenize(sentence)
        grams = _ngrams(tokens, n)
        if not grams:
            scores[idx] = 0.0
        else:
            scores[idx] = sum(ngram_freq[g] for g in grams) / len(grams)

    top_indices = sorted(
        sorted(scores, key=scores.__getitem__, reverse=True)[:top_k]
    )
    return " ".join(sentences[i] for i in top_indices)


def summarize_with_details(text: str, n: int = 3, top_k: int = 5) -> dict:
    """
    Summarize text and return sentence scores plus the most frequent n-grams.
    """
    sentences = _split_sentences(text)
    all_tokens = _tokenize(text)
    ngram_freq = Counter(_ngrams(all_tokens, n))

    scores: dict[int, float] = {}
    for idx, sentence in enumerate(sentences):
        tokens = _tokenize(sentence)
        grams = _ngrams(tokens, n)
        if not grams:
            scores[idx] = 0.0
        else:
            scores[idx] = sum(ngram_freq[g] for g in grams) / len(grams)

    if len(sentences) <= top_k:
        top_indices = list(range(len(sentences)))
    else:
        top_indices = sorted(
            sorted(scores, key=scores.__getitem__, reverse=True)[:top_k]
        )

    selected_sentences = [
        {
            "sentence": sentences[i],
            "score": round(scores.get(i, 0.0), 3),
            "original_index": i,
            "top_trigrams": [
                " ".join(gram)
                for gram in sorted(
                    _ngrams(_tokenize(sentences[i]), n),
                    key=lambda gram: (-ngram_freq[gram], " ".join(gram)),
                )[:3]
            ],
        }
        for i in top_indices
    ]

    top_trigrams = [
        {
            "trigram": " ".join(gram),
            "count": count,
        }
        for gram, count in sorted(
            ngram_freq.items(),
            key=lambda item: (-item[1], " ".join(item[0])),
        )[:8]
    ]

    return {
        "summary": " ".join(item["sentence"] for item in selected_sentences),
        "summary_sentences": selected_sentences,
        "top_trigrams": top_trigrams,
        "top_trigrams_order": "desc",
    }
