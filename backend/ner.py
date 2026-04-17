import spacy
from functools import lru_cache

LABEL_COLORS: dict[str, str] = {
    "PERSON":      "#a8d8ea",
    "ORG":         "#f9d56e",
    "GPE":         "#b8f0b8",
    "LOC":         "#c3f0ca",
    "DATE":        "#ffc8a2",
    "TIME":        "#ffd6a5",
    "MONEY":       "#d4a5f5",
    "PERCENT":     "#f5a5c8",
    "EVENT":       "#a5c8f5",
    "PRODUCT":     "#f5d0a5",
    "LAW":         "#d0f5a5",
    "LANGUAGE":    "#a5f5e8",
    "NORP":        "#f5a5a5",
    "FAC":         "#c8a5f5",
    "WORK_OF_ART": "#f5f0a5",
    "QUANTITY":    "#a5f5b8",
    "ORDINAL":     "#f0a5f5",
    "CARDINAL":    "#a5d0f5",
    "MISC":        "#e8d5b0",
}

_HF_LABEL_MAP = {"PER": "PERSON", "ORG": "ORG", "LOC": "LOC", "MISC": "MISC"}


@lru_cache(maxsize=2)
def _load_spacy(model_name: str):
    return spacy.load(model_name)


@lru_cache(maxsize=1)
def _load_hf():
    try:
        from transformers import pipeline as hf_pipeline
    except ModuleNotFoundError as e:
        raise ValueError(
            "HuggingFace NER requires transformers and torch. "
            "Set NER_BACKEND=huggingface and rebuild the backend container."
        ) from e

    return hf_pipeline(
        "ner",
        model="dslim/bert-base-NER",
        aggregation_strategy="simple",
    )


def _spacy_ner(text: str, model_name: str) -> list[dict]:
    try:
        nlp = _load_spacy(model_name)
    except OSError as e:
        raise ValueError(
            f"spaCy model {model_name} is not installed. "
            f"Run: python -m spacy download {model_name}"
        ) from e
    doc = nlp(text)
    return [
        {
            "text": ent.text,
            "label": ent.label_,
            "start": ent.start_char,
            "end": ent.end_char,
            "color": LABEL_COLORS.get(ent.label_, "#e0e0e0"),
        }
        for ent in doc.ents
    ]


def _hf_ner(text: str) -> list[dict]:
    pipe = _load_hf()
    results = pipe(text[:100_000])
    entities = []
    for r in results:
        label = _HF_LABEL_MAP.get(r["entity_group"], r["entity_group"])
        entities.append(
            {
                "text": r["word"],
                "label": label,
                "start": r["start"],
                "end": r["end"],
                "color": LABEL_COLORS.get(label, "#e0e0e0"),
            }
        )
    return entities


def extract_entities(text: str, ner_engine: str = "spacy_lg") -> list[dict]:
    if ner_engine == "hf_bert":
        return _hf_ner(text)

    spacy_models = {
        "spacy_lg": "en_core_web_lg",
    }
    model_name = spacy_models.get(ner_engine)
    if not model_name:
        raise ValueError(f"Unsupported NER engine: {ner_engine}")

    return _spacy_ner(text, model_name)
