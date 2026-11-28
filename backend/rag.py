import json
import re
from functools import lru_cache
from pathlib import Path

CORPUS_PATH = Path("datasets/rag/official_sources.jsonl")
STOPWORDS = {
    "what", "which", "where", "when", "how", "why", "who", "do", "does", "did",
    "is", "are", "was", "were", "can", "could", "should", "would", "will",
    "want", "need", "have", "has", "get", "apply", "application", "documents",
    "document", "required", "help", "please", "tell", "about", "with", "from",
    "into", "this", "that", "these", "those", "the", "and", "for", "you", "your",
}


@lru_cache(maxsize=1)
def load_corpus() -> list[dict]:
    records = []
    with CORPUS_PATH.open("r", encoding="utf-8") as handle:
        for line in handle:
            if line.strip():
                records.append(json.loads(line))
    return records


def tokenize(text: str) -> set[str]:
    return {token for token in re.findall(r"[\w]+", str(text).lower(), re.UNICODE) if len(token) > 1}


def score_record(record: dict, query: str, query_tokens: set[str]) -> float:
    lowered = query.lower()
    meaningful = query_tokens - STOPWORDS
    keyword_hits = 0
    keyword_tokens: set[str] = set()
    for keyword in record.get("keywords", []):
        if keyword.lower() in lowered:
            keyword_hits += 1
        keyword_tokens |= tokenize(keyword)

    keyword_overlap = len(keyword_tokens & meaningful)
    if keyword_hits == 0 and keyword_overlap == 0:
        return 0.0

    text_overlap = len(tokenize(record.get("text", "")) & meaningful)
    return keyword_hits * 3.0 + keyword_overlap * 1.0 + text_overlap * 0.5


def retrieve(query: str, top_k: int = 4) -> list[dict]:
    query_tokens = tokenize(query)
    scored = []
    for record in load_corpus():
        score = score_record(record, query, query_tokens)
        if score > 0:
            scored.append((score, record))
    scored.sort(key=lambda item: item[0], reverse=True)
    return [record for _, record in scored[:top_k]]


def build_context(records: list[dict]) -> str:
    blocks = []
    for index, record in enumerate(records, start=1):
        blocks.append(
            f"[{index}] {record['source_title']}\n"
            f"URL: {record['source_url']}\n"
            f"Checked: {record['last_checked']}\n"
            f"{record['text']}"
        )
    return "\n\n".join(blocks)


def format_sources(records: list[dict]) -> str:
    return "\n".join(f"- {record['source_title']}: {record['source_url']}" for record in records)
