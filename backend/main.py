import io
import os
import importlib.util

from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pypdf import PdfReader

from llm_summary import summarize_abstractive
from ner import extract_entities
from re_extraction import extract_relations
from schemas import AppConfig, ExtractResponse
from summarizer import summarize_with_details

load_dotenv()

MAX_DOCUMENT_CHARS = int(os.getenv("MAX_DOCUMENT_CHARS", "120000"))
MAX_RELATION_CHARS = int(os.getenv("MAX_RELATION_CHARS", "16000"))

app = FastAPI(title="DocIE API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_methods=["*"],
    allow_headers=["*"],
)


def _read_file(file: UploadFile) -> str:
    content = file.file.read()
    if file.filename and file.filename.lower().endswith(".pdf"):
        reader = PdfReader(io.BytesIO(content))
        return "\n".join(
            page.extract_text() or "" for page in reader.pages
        )
    return content.decode("utf-8", errors="replace")


@app.post("/extract", response_model=ExtractResponse)
async def extract(
    file: UploadFile = File(...),
    ner_engine: str = Form("spacy_lg"),
    summary_sentences: int = Form(5),
    summary_mode: str = Form("extractive"),
    model_override: str = Form(""),
):
    if not file.filename or not (
        file.filename.lower().endswith(".txt")
        or file.filename.lower().endswith(".pdf")
    ):
        raise HTTPException(
            status_code=400, detail="Only .txt and .pdf files are supported."
        )

    text = _read_file(file)
    if not text.strip():
        raise HTTPException(status_code=400, detail="Document appears to be empty.")

    warnings = []
    if len(text) > MAX_DOCUMENT_CHARS:
        text = text[:MAX_DOCUMENT_CHARS]
        warnings.append(
            f"Document text was truncated to {MAX_DOCUMENT_CHARS:,} characters."
        )

    try:
        entities = extract_entities(text, ner_engine=ner_engine)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    relation_error = None
    try:
        relation_text = text
        if len(relation_text) > MAX_RELATION_CHARS:
            relation_text = relation_text[:MAX_RELATION_CHARS]
            warnings.append(
                f"Relation extraction used the first {MAX_RELATION_CHARS:,} characters."
            )
        relations = extract_relations(relation_text, entities, model=model_override or None)
    except ValueError as e:
        relations = []
        relation_error = str(e)
    except Exception as e:
        relations = []
        relation_error = f"Relation extraction failed: {e}"

    summary_details = summarize_with_details(text, top_k=summary_sentences)
    abstractive_summary = None
    summary_error = None
    if summary_mode in {"abstractive", "both"}:
        try:
            abstractive_summary = summarize_abstractive(text, model=model_override or None)
        except ValueError as e:
            summary_error = str(e)
        except Exception as e:
            summary_error = f"Abstractive summary failed: {e}"

    return {
        "text": text,
        "entities": entities,
        "relations": relations,
        "relation_error": relation_error,
        "summary": summary_details["summary"],
        "abstractive_summary": abstractive_summary,
        "summary_error": summary_error,
        "summary_mode": summary_mode,
        "summary_sentences": summary_details["summary_sentences"],
        "top_trigrams": summary_details["top_trigrams"],
        "top_trigrams_order": summary_details["top_trigrams_order"],
        "warnings": warnings,
    }


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/config", response_model=AppConfig)
def config():
    return {
        "max_document_chars": MAX_DOCUMENT_CHARS,
        "max_relation_chars": MAX_RELATION_CHARS,
        "groq_configured": bool(os.getenv("GROQ_API_KEY")),
        "ner_backend": os.getenv("NER_BACKEND", "spacy"),
        "hf_bert_available": importlib.util.find_spec("transformers") is not None
        and importlib.util.find_spec("torch") is not None,
    }
