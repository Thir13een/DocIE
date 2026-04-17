import ast
import json
import os
import re
from groq import Groq

DEFAULT_MODEL = "llama-3.3-70b-versatile"
DEFAULT_RELATION_TEXT_CHARS = 16000
RETRY_RELATION_TEXT_CHARS = 8000
MAX_RELATION_ENTITIES = 80
RETRY_RELATION_ENTITIES = 40

SYSTEM_PROMPT = """You are an information extraction assistant.
Given a document and a list of named entities, extract all meaningful relations between entities.

Return ONLY a valid JSON array. Each element must have:
  - "subject":  the source entity text
  - "relation": a short relation label (e.g. "works_at", "located_in", "founded_by")
  - "object":   the target entity text
  - "evidence": a short exact sentence or phrase from the document supporting the relation

If no relations are found, return an empty array [].
Do not include any explanation outside the JSON."""

REPAIR_PROMPT = """Convert the following relation extraction output into ONLY valid JSON.
Return a JSON array. Each item must have subject, relation, object, and evidence.
If the output cannot be repaired, return [].

Output to repair:
{raw}"""


def _strip_code_fences(raw: str) -> str:
    raw = raw.strip()
    if not raw.startswith("```"):
        return raw

    parts = raw.split("```")
    if len(parts) < 2:
        return raw

    body = parts[1].strip()
    if body.lower().startswith("json"):
        body = body[4:].strip()
    return body


def _loads_jsonish(value: str) -> object:
    cleaned = value.strip()
    cleaned = cleaned.replace("\u201c", '"').replace("\u201d", '"')
    cleaned = cleaned.replace("\u2018", "'").replace("\u2019", "'")
    cleaned = re.sub(r",\s*([}\]])", r"\1", cleaned)

    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        pass

    try:
        return ast.literal_eval(cleaned)
    except (SyntaxError, ValueError):
        pass

    # Handle a common LLM slip: unquoted object keys.
    key_fixed = re.sub(r"([{,]\s*)([A-Za-z_][A-Za-z0-9_]*)\s*:", r'\1"\2":', cleaned)
    try:
        return json.loads(key_fixed)
    except json.JSONDecodeError:
        try:
            return ast.literal_eval(key_fixed)
        except (SyntaxError, ValueError) as exc:
            raise ValueError("Relation extraction returned invalid JSON.") from exc


def _extract_json_payload(raw: str) -> object:
    cleaned = _strip_code_fences(raw)

    try:
        return _loads_jsonish(cleaned)
    except (json.JSONDecodeError, SyntaxError, ValueError):
        pass

    array_start = cleaned.find("[")
    array_end = cleaned.rfind("]")
    if array_start != -1 and array_end != -1 and array_start < array_end:
        return _loads_jsonish(cleaned[array_start : array_end + 1])

    object_start = cleaned.find("{")
    object_end = cleaned.rfind("}")
    if object_start != -1 and object_end != -1 and object_start < object_end:
        return _loads_jsonish(cleaned[object_start : object_end + 1])

    raise ValueError("Relation extraction returned invalid JSON.")


def _normalize_relations(payload: object) -> list[dict]:
    if isinstance(payload, dict):
        payload = payload.get("relations", [])

    if not isinstance(payload, list):
        raise ValueError("Relation extraction JSON must be a list.")

    relations: list[dict] = []
    for item in payload:
        if not isinstance(item, dict):
            continue

        subject = item.get("subject") or item.get("source") or item.get("head")
        relation = item.get("relation") or item.get("predicate") or item.get("type")
        obj = item.get("object") or item.get("target") or item.get("tail")
        evidence = item.get("evidence") or item.get("sentence") or item.get("support")

        if not subject or not relation or not obj:
            continue

        normalized = {
            "subject": str(subject).strip(),
            "relation": str(relation).strip(),
            "object": str(obj).strip(),
            "evidence": str(evidence).strip() if evidence else None,
        }
        relations.append(normalized)

    return relations


def _call_groq(client: Groq, model: str, messages: list[dict], max_tokens: int = 1200) -> str:
    response = client.chat.completions.create(
        model=model,
        messages=messages,
        temperature=0.0,
        max_tokens=max_tokens,
    )
    return response.choices[0].message.content or ""


def _repair_relation_json(client: Groq, model: str, raw: str) -> list[dict]:
    repaired = _call_groq(
        client,
        model,
        [
            {
                "role": "system",
                "content": "You repair malformed JSON. Return only valid JSON and no prose.",
            },
            {"role": "user", "content": REPAIR_PROMPT.format(raw=raw[:8000])},
        ],
        max_tokens=2048,
    )
    return _normalize_relations(_extract_json_payload(repaired))


def _is_prompt_too_large_error(error: Exception) -> bool:
    message = str(error).lower()
    return (
        "request too large" in message
        or "rate_limit_exceeded" in message
        or "tokens per minute" in message
        or "tpm" in message
        or "413" in message
    )


def _is_daily_rate_limit_error(error: Exception) -> bool:
    message = str(error).lower()
    return "tokens per day" in message or "tpd" in message


def _friendly_rate_limit_error(error: Exception) -> ValueError:
    message = str(error)
    wait_match = re.search(r"try again in ([^.'}]+)", message, flags=re.IGNORECASE)
    wait = wait_match.group(1).strip() if wait_match else "a few minutes"
    return ValueError(
        f"Groq daily token limit reached for relation extraction. Try again in {wait}, "
        "or choose the faster LLaMA 3.1 8B model to use fewer tokens."
    )


def _relation_budget_for_model(model: str, retry: bool = False) -> tuple[int, int]:
    lowered = model.lower()
    if retry:
        return RETRY_RELATION_TEXT_CHARS, RETRY_RELATION_ENTITIES
    if "qwen" in lowered:
        return 10000, 50
    if "8b" in lowered or "instant" in lowered:
        return 12000, 60
    return DEFAULT_RELATION_TEXT_CHARS, MAX_RELATION_ENTITIES


def _build_relation_prompt(text: str, entities: list[dict], model: str, retry: bool = False) -> str:
    max_chars, max_entities = _relation_budget_for_model(model, retry=retry)
    trimmed_text = text[:max_chars]
    trimmed_entities = entities[:max_entities]
    entity_list = ", ".join(
        f"{e['text']} ({e['label']})" for e in trimmed_entities
    )
    omitted = []
    if len(text) > len(trimmed_text):
        omitted.append(f"document truncated to {len(trimmed_text):,} chars")
    if len(entities) > len(trimmed_entities):
        omitted.append(f"entities truncated to {len(trimmed_entities)} items")
    omitted_note = f"\n\nLimits applied: {', '.join(omitted)}." if omitted else ""

    return f"""Document:
{trimmed_text}

Identified entities: {entity_list}
{omitted_note}

Extract all relations between the entities above."""


def _parse_relations_or_repair(client: Groq, model: str, raw: str) -> list[dict]:
    try:
        return _normalize_relations(_extract_json_payload(raw))
    except (json.JSONDecodeError, SyntaxError, ValueError):
        try:
            return _repair_relation_json(client, model, raw)
        except Exception as repair_error:
            raise ValueError(
                "Relation extraction returned malformed JSON and repair failed."
            ) from repair_error


def extract_relations(
    text: str,
    entities: list[dict],
    api_key: str | None = None,
    model: str | None = None,
) -> list[dict]:
    """
    Use a Groq LLM to extract document-level relations.

    Model is resolved in order: argument -> GROQ_MODEL env var -> default (llama-3.3-70b-versatile).

    Args:
        text:     Document text.
        entities: Entity dicts from ner.extract_entities().
        api_key:  Groq API key (falls back to GROQ_API_KEY env var).

    Returns:
        List of relation dicts with keys: subject, relation, object.
    """
    key = api_key or os.getenv("GROQ_API_KEY")
    if not key:
        raise ValueError("Groq API key not provided.")

    resolved_model = model or os.getenv("GROQ_MODEL", DEFAULT_MODEL)
    client = Groq(api_key=key)

    user_prompt = _build_relation_prompt(text, entities, resolved_model)
    messages = [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": user_prompt},
    ]

    try:
        raw = _call_groq(client, resolved_model, messages)
    except Exception as e:
        if _is_daily_rate_limit_error(e):
            raise _friendly_rate_limit_error(e) from e
        if not _is_prompt_too_large_error(e):
            raise
        retry_prompt = _build_relation_prompt(text, entities, resolved_model, retry=True)
        retry_messages = [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": retry_prompt},
        ]
        try:
            raw = _call_groq(client, resolved_model, retry_messages, max_tokens=900)
        except Exception as retry_error:
            if _is_daily_rate_limit_error(retry_error):
                raise _friendly_rate_limit_error(retry_error) from retry_error
            raise

    return _parse_relations_or_repair(client, resolved_model, raw)
