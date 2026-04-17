import os
import re

from groq import Groq

DEFAULT_MODEL = "llama-3.3-70b-versatile"
DEFAULT_SUMMARY_CHARS = 12000
RETRY_SUMMARY_CHARS = 6000


def _summary_budget_for_model(model: str, retry: bool = False) -> int:
    if retry:
        return RETRY_SUMMARY_CHARS
    lowered = model.lower()
    if "qwen" in lowered:
        return 8000
    if "8b" in lowered or "instant" in lowered:
        return 10000
    return DEFAULT_SUMMARY_CHARS


def _is_prompt_too_large_error(error: Exception) -> bool:
    message = str(error).lower()
    return (
        "request too large" in message
        or "rate_limit_exceeded" in message
        or "tokens per minute" in message
        or "tpm" in message
        or "413" in message
    )


def _build_prompt(text: str, max_chars: int) -> str:
    return f"""Summarize this document in 5 concise bullet points.
Preserve names, organizations, dates, and important decisions.
Return only the final summary. Do not include reasoning, planning notes, XML tags, or <think> blocks.

Document:
{text[:max_chars]}"""


def clean_abstractive_summary(text: str) -> str:
    cleaned = text.strip()
    cleaned = re.sub(
        r"<think\b[^>]*>.*?(?:</think>|^\s*think>\s*)",
        "",
        cleaned,
        flags=re.IGNORECASE | re.DOTALL | re.MULTILINE,
    )
    cleaned = re.sub(r"<think\b[^>]*>.*", "", cleaned, flags=re.IGNORECASE | re.DOTALL)
    cleaned = re.sub(r".*^\s*think>\s*", "", cleaned, flags=re.IGNORECASE | re.DOTALL | re.MULTILINE)
    cleaned = re.sub(r"</?think\b[^>]*>", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"[\u2610-\u2612\u2715-\u2718\u274c\ufffd]", "", cleaned)
    return cleaned.strip()


def summarize_abstractive(
    text: str,
    api_key: str | None = None,
    model: str | None = None,
    max_chars: int | None = None,
) -> str:
    key = api_key or os.getenv("GROQ_API_KEY")
    if not key:
        raise ValueError("Groq API key not provided.")

    client = Groq(api_key=key)
    resolved_model = model or os.getenv("GROQ_MODEL", DEFAULT_MODEL)

    def call(chars: int):
        return client.chat.completions.create(
            model=resolved_model,
            messages=[
                {"role": "system", "content": "You write concise document summaries."},
                {"role": "user", "content": _build_prompt(text, chars)},
            ],
            temperature=0.1,
            max_tokens=512,
        )

    try:
        response = call(max_chars or _summary_budget_for_model(resolved_model))
    except Exception as e:
        if not _is_prompt_too_large_error(e):
            raise
        response = call(_summary_budget_for_model(resolved_model, retry=True))

    return clean_abstractive_summary(response.choices[0].message.content or "")
