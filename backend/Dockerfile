FROM python:3.12-slim

WORKDIR /app

COPY requirements.txt requirements-hf.txt ./
ARG NER_BACKEND=spacy

RUN pip install --no-cache-dir -r requirements.txt && \
    if [ "$NER_BACKEND" = "huggingface" ]; then pip install --no-cache-dir -r requirements-hf.txt; fi && \
    python -m spacy download en_core_web_lg

COPY . .

EXPOSE 8000

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
