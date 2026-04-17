# DocIE

![Next.js](https://img.shields.io/badge/Next.js-16-black?style=for-the-badge&logo=nextdotjs)
![FastAPI](https://img.shields.io/badge/FastAPI-Backend-009688?style=for-the-badge&logo=fastapi)
![TypeScript](https://img.shields.io/badge/TypeScript-UI-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Groq](https://img.shields.io/badge/Groq-LLM-F55036?style=for-the-badge)
![Docker](https://img.shields.io/badge/Docker-Ready-2496ED?style=for-the-badge&logo=docker&logoColor=white)

DocIE is a document information extraction app for `.txt` and `.pdf` files. It extracts named entities, entity relationships, and summaries through a FastAPI backend and a responsive Next.js frontend.

## What It Does

| Feature | Output |
| --- | --- |
| Named entity recognition | People, organizations, locations, dates, events, products, and other entity labels |
| Relation extraction | Subject-relation-object triples with evidence snippets |
| Summarization | Extractive summaries, AI summaries, or both |
| Graph view | Interactive relation graph with mouse-wheel zoom and drag-to-pan |
| Export | JSON, entity CSV, relation CSV, and Markdown report |

## Interface

- Responsive layout for desktop, tablet, and narrow screens.
- Centered extraction progress flow.
- Configurable NER engine, Groq model, and summary mode.
- Searchable relation cards.
- Interactive relation graph with reset, zoom percentage, drag, and scroll controls.

## Stack

| Layer | Tools |
| --- | --- |
| Frontend | Next.js, React, TypeScript, Tailwind CSS, Framer Motion |
| Backend | FastAPI, spaCy, Groq, pypdf |
| Runtime | Docker Compose |
| Optional NER | HuggingFace BERT NER |

## Project Structure

```text
DocIE/
  backend/
    main.py             FastAPI app and extraction route
    ner.py              spaCy and HuggingFace NER engines
    re_extraction.py    Groq-backed relation extraction
    summarizer.py       Extractive summary scoring
    llm_summary.py      Groq-backed abstractive summaries
    schemas.py          API response models
  frontend/
    app/page.tsx        Main UI shell
    app/components/     Upload, export, NER, relations, and summary views
  docker-compose.yml    Backend and frontend services
  setup.py              Interactive Docker setup helper
```

## Environment

Create `.env` in the project root:

```env
GROQ_API_KEY=your_groq_key_here
NER_BACKEND=spacy
```

`GROQ_API_KEY` enables relation extraction and AI summaries. Without it, DocIE still returns entities and extractive summaries.

`NER_BACKEND` controls Docker build dependencies:

| Value | Behavior |
| --- | --- |
| `spacy` | Installs spaCy and the large English model |
| `huggingface` | Adds BERT NER dependencies from `backend/requirements-hf.txt` |

## Run With Docker

```bash
docker compose up --build
```

Open:

| Service | URL |
| --- | --- |
| Frontend | `http://localhost:3000` |
| Backend health | `http://localhost:8000/health` |

## Run Locally

Backend:

```bash
cd backend
pip install -r requirements.txt
python -m spacy download en_core_web_lg
uvicorn main:app --reload --port 8000
```

Frontend:

```bash
cd frontend
npm install
npm run dev
```

## API

### `POST /extract`

Multipart form fields:

| Field | Required | Notes |
| --- | --- | --- |
| `file` | Yes | `.txt` or `.pdf` |
| `ner_engine` | No | `spacy_lg` or `hf_bert` |
| `summary_mode` | No | `extractive`, `abstractive`, or `both` |
| `summary_sentences` | No | Defaults to `5` |
| `model_override` | No | Groq model ID |

Example response:

```json
{
  "text": "Document text",
  "entities": [],
  "relations": [],
  "relation_error": null,
  "summary": "Extractive summary",
  "abstractive_summary": "AI summary",
  "summary_error": null,
  "summary_mode": "both",
  "warnings": []
}
```

## Checks

Frontend:

```bash
cd frontend
npm run lint
npm run build
```

Backend:

```bash
python -m compileall backend
```

## Notes

- Groq on-demand accounts can hit token-per-day limits. If relation extraction is rate-limited, wait for reset or use the faster LLaMA 3.1 8B model.
- BERT NER requires rebuilding Docker with `NER_BACKEND=huggingface`.
- The UI sanitizes malformed model output such as reasoning tags and unsupported PDF glyphs before rendering summaries.
