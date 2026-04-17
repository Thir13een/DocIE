from pydantic import BaseModel


class Entity(BaseModel):
    text: str
    label: str
    start: int
    end: int
    color: str


class Relation(BaseModel):
    subject: str
    relation: str
    object: str
    evidence: str | None = None


class SummarySentence(BaseModel):
    sentence: str
    score: float
    original_index: int
    top_trigrams: list[str] = []


class TrigramStat(BaseModel):
    trigram: str
    count: int


class ExtractResponse(BaseModel):
    text: str
    entities: list[Entity]
    relations: list[Relation]
    relation_error: str | None = None
    summary: str
    abstractive_summary: str | None = None
    summary_error: str | None = None
    summary_mode: str
    summary_sentences: list[SummarySentence]
    top_trigrams: list[TrigramStat]
    top_trigrams_order: str
    warnings: list[str] = []


class AppConfig(BaseModel):
    max_document_chars: int
    max_relation_chars: int
    groq_configured: bool
    ner_backend: str
    hf_bert_available: bool
